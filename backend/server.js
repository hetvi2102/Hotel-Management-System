
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

// Temporary order storage
let orders = [];

// Receive customer order
app.post('/orders', (req, res) => {
  const { tableNumber, items, totalAmount } = req.body;

  const newOrder = {
    id: Date.now(),
    tableNumber,
    items,
    totalAmount,
    status: 'New Order'
  };

  orders.push(newOrder);

  res.json({
    message: 'Order received successfully!',
    order: newOrder
  });
});

// Show all orders
app.get('/orders', (req, res) => {
  res.json(orders);
});

// Update order status
app.put('/orders/:id', (req, res) => {
  const orderId = Number(req.params.id);
  const { status } = req.body;

  const order = orders.find(item => item.id === orderId);

  if (!order) {
    return res.status(404).json({
      message: 'Order not found'
    });
  }

  const allowedStatuses = ['New Order', 'Preparing', 'Ready'];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      message: 'Invalid order status'
    });
  }

  order.status = status;

  res.json({
    message: 'Order status updated successfully!',
    order
  });
});

app.listen(5000, () => {
  console.log('Server running on port 5000');
});
