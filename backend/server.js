
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const mongoose = require('mongoose');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
app.set('trust proxy', 1);

const apiRouter = express.Router();
const frontendDistPath = path.join(__dirname, '../frontend/dist');
const frontendIndexPath = path.join(frontendDistPath, 'index.html');

// CORS Configuration
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptionsDelegate = (req, callback) => {
  const origin = req.header('Origin');

  if (!origin) {
    return callback(null, { origin: true });
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const host = req.get('host');
  const sameOriginHttp = host ? `http://${host}` : '';
  const sameOriginHttps = host ? `https://${host}` : '';
  const requestOrigin = host ? `${req.protocol}://${host}` : '';

  const isAllowed =
    allowedOrigins.length === 0 ||
    allowedOrigins.includes(normalizedOrigin) ||
    normalizedOrigin === requestOrigin ||
    normalizedOrigin === sameOriginHttp ||
    normalizedOrigin === sameOriginHttps;

  callback(null, {
    origin: isAllowed,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  });
};

app.use(cors(corsOptionsDelegate));
app.use(express.json({ limit: '1mb' }));

// Prevent API Response Caching
apiRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// Order Schema
const orderSchema = new mongoose.Schema({
  tableNumber: {
    type: String,
    required: true,
    trim: true
  },
  tokenNumber: {
  type: Number,
  unique: true,
  required: true
},
  items: {
    type: Array,
    required: true
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['New Order', 'Preparing', 'Ready', 'Cancelled'],
    default: 'New Order'
  },
  cancelledAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

// Bill Schema
const billSchema = new mongoose.Schema({
  orderId: {
    type: String,
    required: true,
    trim: true
  },
  tableNumber: {
    type: String,
    required: true,
    trim: true
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['Pending', 'Bill Generated', 'Paid', 'Cancelled'],
    default: 'Pending'
  }
}, { timestamps: true });

// Inventory Schema
const inventorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  stock: {
    type: Number,
    default: 20,
    min: 0
  },
  lowStockLimit: {
    type: Number,
    default: 5,
    min: 0
  }
}, { timestamps: true });

// Inventory History Schema
const inventoryHistorySchema = new mongoose.Schema({
  itemName: {
    type: String,
    required: true,
    trim: true
  },
  action: {
    type: String,
    enum: [
      'Stock Added',
      'Stock Deducted',
      'Stock Updated',
      'Stock Restored'
    ],
    required: true
  },
  previousStock: {
    type: Number,
    required: true
  },
  changedQuantity: {
    type: Number,
    required: true
  },
  newStock: {
    type: Number,
    required: true
  },
  orderId: {
    type: String,
    default: ''
  }
}, { timestamps: true });

// Menu Item Schema
const menuItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  mainCategory: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  imageUrl: {
    type: String,
    default: ''
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

// Models
const Order = mongoose.model('Order', orderSchema);
const counterSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true
  },
  sequence: {
    type: Number,
    default: 0
  }
});

const Counter = mongoose.model('Counter', counterSchema);
const BillRequest = mongoose.model('BillRequest', billSchema);
const Inventory = mongoose.model('Inventory', inventorySchema);
const InventoryHistory = mongoose.model(
  'InventoryHistory',
  inventoryHistorySchema
);
const MenuItem = mongoose.model('MenuItem', menuItemSchema);

// ==========================================
// MENU MANAGEMENT
// ==========================================

// Get Active Menu Items
apiRouter.get('/menu', async (req, res) => {
  try {
    const menuItems = await MenuItem.find({ isActive: true });
    res.json(menuItems);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Initialize Menu Items
apiRouter.post('/menu/initialize', async (req, res) => {
  try {
    const items = req.body?.items;

    if (!Array.isArray(items)) {
      return res.status(400).json({
        message: 'Items must be an array'
      });
    }

    const operations = items
      .filter((item) =>
        item?.name &&
        item?.mainCategory &&
        item?.category &&
        Number.isFinite(Number(item.price))
      )
      .map((item) => ({
        updateOne: {
          filter: { name: item.name.trim() },
          update: {
            $setOnInsert: {
              name: item.name.trim(),
              mainCategory: item.mainCategory,
              category: item.category,
              price: Number(item.price),
              description: item.description || '',
              imageUrl: item.imageUrl || '',
              isActive: true
            }
          },
          upsert: true
        }
      }));

    if (operations.length > 0) {
      await MenuItem.bulkWrite(operations);
    }

    const menuItems = await MenuItem.find({ isActive: true });
    res.json(menuItems);
  } catch (error) {
    console.error('Initialize Menu Error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// Add New Menu Item
apiRouter.post('/menu', async (req, res) => {
  try {
    const {
      name,
      mainCategory,
      category,
      price,
      description,
      imageUrl
    } = req.body;

    if (
      !name ||
      !mainCategory ||
      !category ||
      price === undefined ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: 'Please fill all required fields with valid values'
      });
    }

    const existingItem = await MenuItem.findOne({
      name: name.trim()
    });

    if (existingItem) {
      if (existingItem.isActive) {
        return res.status(400).json({
          message: 'Food item already exists'
        });
      }

      // Reactivate previously deleted item
      existingItem.mainCategory = mainCategory;
      existingItem.category = category;
      existingItem.price = Number(price);
      existingItem.description = description || '';
      existingItem.imageUrl = imageUrl || '';
      existingItem.isActive = true;

      await existingItem.save();

      await Inventory.findOneAndUpdate(
        { name: existingItem.name },
        {
          $setOnInsert: {
            name: existingItem.name,
            stock: 20,
            lowStockLimit: 5
          }
        },
        { upsert: true, new: true }
      );

      return res.status(200).json(existingItem);
    }

    const newItem = await MenuItem.create({
      name: name.trim(),
      mainCategory,
      category,
      price: Number(price),
      description: description || '',
      imageUrl: imageUrl || '',
      isActive: true
    });

    await Inventory.findOneAndUpdate(
      { name: newItem.name },
      {
        $setOnInsert: {
          name: newItem.name,
          stock: 20,
          lowStockLimit: 5
        }
      },
      { upsert: true, new: true }
    );

    res.status(201).json(newItem);
  } catch (error) {
    console.error('Add Menu Item Error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// Update Menu Item
apiRouter.put('/menu/:id', async (req, res) => {
  try {
    const {
      mainCategory,
      category,
      price,
      description,
      imageUrl
    } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid menu item ID'
      });
    }

    if (
      !mainCategory ||
      !category ||
      price === undefined ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: 'Please provide valid menu item details'
      });
    }

    const item = await MenuItem.findByIdAndUpdate(
      req.params.id,
      {
        mainCategory,
        category,
        price: Number(price),
        description: description || '',
        imageUrl: imageUrl || ''
      },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Menu item not found'
      });
    }

    res.json(item);
  } catch (error) {
    console.error('Update Menu Item Error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// Delete Menu Item (Soft Delete)
apiRouter.delete('/menu/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid menu item ID'
      });
    }

    const item = await MenuItem.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { returnDocument: 'after' }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Menu item not found'
      });
    }

    res.json({
      message: 'Menu item deleted successfully'
    });
  } catch (error) {
    console.error('Delete Menu Item Error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// ==========================================
// HEALTH CHECK
// ==========================================

apiRouter.get('/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;

  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'error',
    database: isConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// INVENTORY MANAGEMENT
// ==========================================

// Get All Inventory Items
apiRouter.get('/inventory', async (req, res) => {
  try {
    const items = await Inventory.find().sort({ name: 1 });
    res.json(items);
  } catch (error) {
    console.error('Fetch Inventory Error:', error.message);
    res.status(500).json({
      message: 'Failed to load inventory'
    });
  }
});

// Initialize Inventory Items
apiRouter.post('/inventory/initialize', async (req, res) => {
  try {
    const items = req.body?.items;

    if (!Array.isArray(items)) {
      return res.status(400).json({
        message: 'Items must be an array'
      });
    }

    const operations = items
      .filter((item) =>
        typeof item?.name === 'string' && item.name.trim()
      )
      .map((item) => ({
        updateOne: {
          filter: { name: item.name.trim() },
          update: {
            $setOnInsert: {
              name: item.name.trim(),
              stock: 20,
              lowStockLimit: 5
            }
          },
          upsert: true
        }
      }));

    if (operations.length > 0) {
      await Inventory.bulkWrite(operations);
    }

    const inventory = await Inventory.find().sort({ name: 1 });
    res.json(inventory);
  } catch (error) {
    console.error('Initialize Inventory Error:', error.message);
    res.status(500).json({
      message: 'Failed to initialize inventory'
    });
  }
});

// Get Inventory Stock History
apiRouter.get('/inventory-history', async (req, res) => {
  try {
    const history = await InventoryHistory.find().sort({
      createdAt: -1
    });

    res.json(history);
  } catch (error) {
    console.error('Fetch Inventory History Error:', error.message);
    res.status(500).json({
      message: 'Failed to load inventory history'
    });
  }
});

// Update Inventory Stock
apiRouter.put('/inventory/:id', async (req, res) => {
  try {
    const { stock, lowStockLimit } = req.body || {};

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid inventory ID'
      });
    }

    if (
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isInteger(lowStockLimit) ||
      lowStockLimit < 0
    ) {
      return res.status(400).json({
        message: 'Stock and low stock limit must be valid non-negative numbers'
      });
    }

    const previousItem = await Inventory.findById(req.params.id);

    if (!previousItem) {
      return res.status(404).json({
        message: 'Inventory item not found'
      });
    }

    const previousStock = previousItem.stock;

    const item = await Inventory.findByIdAndUpdate(
      req.params.id,
      { stock, lowStockLimit },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Inventory item not found'
      });
    }

    if (stock !== previousStock) {
      try {
        await InventoryHistory.create({
          itemName: item.name,
          action: stock > previousStock ? 'Stock Added' : 'Stock Updated',
          previousStock,
          changedQuantity: Math.abs(stock - previousStock),
          newStock: stock,
          orderId: ''
        });
      } catch (historyError) {
        console.error('Stock History Error:', historyError.message);
      }
    }

    res.json(item);
  } catch (error) {
    console.error('Update Inventory Error:', error.message);
    res.status(500).json({
      message: 'Failed to update inventory'
    });
  }
});

// ==========================================
// ORDER MANAGEMENT
// ==========================================

// Place Order
apiRouter.post('/orders', async (req, res) => {
  const deductedItems = [];

  const rollbackStock = async () => {
    await Promise.allSettled(
      deductedItems.map((item) =>
        Inventory.updateOne(
          { _id: item.id },
          { $inc: { stock: item.quantity } }
        )
      )
    );

    deductedItems.length = 0;
  };

  try {
    const rawTable = req.body?.tableNumber;

    const tableNumber = typeof rawTable === 'number'
      ? String(rawTable)
      : typeof rawTable === 'string'
        ? rawTable.trim()
        : '';

    if (!tableNumber) {
      return res.status(400).json({
        message: 'Table number is required'
      });
    }

    const rawItems = req.body?.items;

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({
        message: 'Order must contain at least one item'
      });
    }

    const sanitizedItems = [];
    let computedTotal = 0;

    for (const item of rawItems) {
      const name = typeof item?.name === 'string'
        ? item.name.trim()
        : '';

      const price = Number(item?.price);
      const quantity = Number(item?.quantity);

      if (
        !name ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        return res.status(400).json({
          message: 'Invalid order item details'
        });
      }

      const cleanItem = {
        name,
        price,
        quantity
      };

      if (
        typeof item.description === 'string' &&
        item.description.trim()
      ) {
        cleanItem.description = item.description.trim();
      }

      sanitizedItems.push(cleanItem);
      computedTotal += price * quantity;
    }

    // Combine quantities of duplicate food items
    const quantitiesByName = new Map();

    for (const item of sanitizedItems) {
      quantitiesByName.set(
        item.name,
        (quantitiesByName.get(item.name) || 0) + item.quantity
      );
    }

    // Deduct stock safely from MongoDB
    for (const [name, quantity] of quantitiesByName) {
      const inventoryItem = await Inventory.findOneAndUpdate(
        {
          name,
          stock: { $gte: quantity }
        },
        {
          $inc: { stock: -quantity }
        },
        {
          returnDocument: 'after'
        }
      );

      if (!inventoryItem) {
        await rollbackStock();

        return res.status(409).json({
          message: `${name} is out of stock or insufficient stock is available`
        });
      }

      deductedItems.push({
        id: inventoryItem._id,
        itemName: inventoryItem.name,
        quantity,
        previousStock: inventoryItem.stock + quantity,
        newStock: inventoryItem.stock
      });
    }
    const counter = await Counter.findByIdAndUpdate(
  'orderToken',
  { $inc: { sequence: 1 } },
  {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true
  }
);
    const order = await Order.create({
  tokenNumber: counter.sequence,
  tableNumber,
  items: sanitizedItems,
  totalAmount: Math.round(computedTotal * 100) / 100,
  status: 'New Order'
});

    // Save Stock Deduction History
    try {
      if (deductedItems.length > 0) {
        await InventoryHistory.insertMany(
          deductedItems.map((item) => ({
            itemName: item.itemName,
            action: 'Stock Deducted',
            previousStock: item.previousStock,
            changedQuantity: item.quantity,
            newStock: item.newStock,
            orderId: String(order._id)
          }))
        );
      }
    } catch (historyError) {
      console.error('Order Stock History Error:', historyError.message);
    }

    res.status(201).json(order);
  } catch (error) {
    await rollbackStock();

    console.error('Create Order Error:', error.message);

    res.status(500).json({
      message: 'Failed to place order'
    });
  }
});

// Get All Orders
apiRouter.get('/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('Fetch Orders Error:', error.message);
    res.status(500).json({
      message: 'Failed to load orders'
    });
  }
});

// Get Single Order by ID
apiRouter.get('/orders/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    res.json(order);
  } catch (error) {
    console.error('Fetch Single Order Error:', error.message);
    res.status(500).json({
      message: 'Failed to load order'
    });
  }
});

// Cancel Order and Restore Stock
apiRouter.post('/orders/:id/cancel', async (req, res) => {
  const source = req.body?.source || 'admin';
  const session = await mongoose.startSession();

  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    let cancelledOrder;

    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);

      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status === 'Cancelled') {
        throw new Error('This order is already cancelled');
      }

      // Customer can cancel only New Order
      if (source === 'customer' && order.status !== 'New Order') {
        throw new Error(
          'You can cancel your order only before the kitchen starts preparing it.'
        );
      }

      const billRequest = await BillRequest.findOne({
        orderId: order._id.toString()
      }).session(session);

      if (
        billRequest &&
        ['Bill Generated', 'Paid'].includes(billRequest.status)
      ) {
        throw new Error(
          'Cannot cancel this order because its bill is generated or paid'
        );
      }

      // Combine duplicate food items
      const itemQuantities = new Map();

      for (const item of order.items) {
        const itemName = String(item.name || '').trim();
        const quantity = Number(item.quantity);

        if (!itemName || !Number.isInteger(quantity) || quantity <= 0) {
          throw new Error('Invalid item details in this order');
        }

        itemQuantities.set(
          itemName,
          (itemQuantities.get(itemName) || 0) + quantity
        );
      }

      const historyRecords = [];

      // Restore stock for every item
      for (const [itemName, quantity] of itemQuantities) {
        const inventoryItem = await Inventory.findOneAndUpdate(
          { name: itemName },
          { $inc: { stock: quantity } },
          {
            new: true,
            session,
            runValidators: true
          }
        );

        if (!inventoryItem) {
          throw new Error(`Inventory item not found: ${itemName}`);
        }

        historyRecords.push({
          itemName,
          action: 'Stock Restored',
          previousStock: inventoryItem.stock - quantity,
          changedQuantity: quantity,
          newStock: inventoryItem.stock,
          orderId: order._id.toString()
        });
      }

      // Cancel pending bill request
      if (billRequest && billRequest.status === 'Pending') {
        billRequest.status = 'Cancelled';
        await billRequest.save({ session });
      }

      // Cancel order
      order.set({
        status: 'Cancelled',
        cancelledAt: new Date()
      });

      await order.save({ session });

      // Save Stock Restoration History
      if (historyRecords.length > 0) {
        await InventoryHistory.insertMany(historyRecords, { session });
      }

      cancelledOrder = order;
    });

    res.json({
      message: 'Order cancelled and stock restored successfully',
      order: cancelledOrder
    });
  } catch (error) {
    console.log('Cancel Order Error:', error);

    res.status(400).json({
      message: error.message || 'Could not cancel order'
    });
  } finally {
    await session.endSession();
  }
});

// Update Order Status
apiRouter.put('/orders/:id', async (req, res) => {
  try {
    const { status } = req.body || {};

    const allowedStatuses = [
      'New Order',
      'Preparing',
      'Ready'
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid order status'
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );

    if (!order) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    res.json(order);
  } catch (error) {
    console.error('Update Order Error:', error.message);
    res.status(500).json({
      message: 'Failed to update order status'
    });
  }
});

// ==========================================
// BILL MANAGEMENT
// ==========================================

// Customer Requests Bill
apiRouter.post('/bill-requests', async (req, res) => {
  try {
    const rawOrderId = req.body?.orderId;
    const orderId = typeof rawOrderId === 'string'
      ? rawOrderId.trim()
      : '';

    if (!orderId || !mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        message: 'Valid order ID is required'
      });
    }

    const existingBill = await BillRequest.findOne({ orderId });

    if (existingBill) {
      return res.status(200).json(existingBill);
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    // Do not allow bill request for cancelled orders
    if (order.status === 'Cancelled') {
      return res.status(400).json({
        message: 'Cannot request a bill for a cancelled order'
      });
    }

    const bill = await BillRequest.create({
      orderId: String(order._id),
      tableNumber: order.tableNumber,
      totalAmount: order.totalAmount,
      status: 'Pending'
    });

    res.status(201).json(bill);
  } catch (error) {
    console.error('Create Bill Request Error:', error.message);
    res.status(500).json({
      message: 'Failed to create bill request'
    });
  }
});

// Get Bill Requests
apiRouter.get('/bill-requests', async (req, res) => {
  try {
    const bills = await BillRequest.find().sort({ createdAt: -1 });
    res.json(bills);
  } catch (error) {
    console.error('Fetch Bill Requests Error:', error.message);
    res.status(500).json({
      message: 'Failed to load bill requests'
    });
  }
});

// Update Bill Status
apiRouter.put('/bill-requests/:id', async (req, res) => {
  try {
    const { status } = req.body || {};

    const allowedStatuses = [
      'Pending',
      'Bill Generated',
      'Paid',
      'Cancelled'
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid bill status'
      });
    }

    const lookupId = req.params.id;

    const filter = mongoose.isValidObjectId(lookupId)
      ? { $or: [{ orderId: lookupId }, { _id: lookupId }] }
      : { orderId: lookupId };

    const bill = await BillRequest.findOneAndUpdate(
      filter,
      { status },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );

    if (!bill) {
      return res.status(404).json({
        message: 'Bill request not found'
      });
    }

    res.json(bill);
  } catch (error) {
    console.error('Update Bill Request Error:', error.message);
    res.status(500).json({
      message: 'Failed to update bill status'
    });
  }
});

// ==========================================
// MOUNT API ROUTES
// ==========================================

app.use('/api', apiRouter);

app.use('/api', (req, res) => {
  res.status(404).json({
    message: 'API route not found'
  });
});

// ==========================================
// SERVE FRONTEND
// ==========================================

if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistPath));

  app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html')) {
      return next();
    }

    res.sendFile(frontendIndexPath, (error) => {
      if (error) next(error);
    });
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      status: 'ok',
      message: 'Hotel Management System API is running. Run frontend build to serve the web UI.'
    });
  });
}

// ==========================================
// CONNECT MONGODB AND START SERVER
// ==========================================

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error(
    'MONGO_URI environment variable is missing. Set it in backend/.env or your hosting dashboard.'
  );
  process.exit(1);
}

mongoose.connect(MONGO_URI, {
  serverSelectionTimeoutMS: 10000
})
  .then(() => {
    console.log('MongoDB Connected Successfully');

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);

      if (fs.existsSync(frontendIndexPath)) {
        console.log(`Serving frontend build from ${frontendDistPath}`);
      }
    });

    const shutdown = () => {
      console.log('Shutting down server...');

      server.close(() => {
        mongoose.connection.close(false).finally(() => process.exit(0));
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  })
  .catch((error) => {
    console.error('MongoDB Connection Failed:', error.message);
    console.error(
      'Check MONGO_URI and make sure MongoDB Atlas Network Access allows your server IP (0.0.0.0/0 for cloud hosts).'
    );
    process.exit(1);
  });
