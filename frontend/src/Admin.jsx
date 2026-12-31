import { useEffect, useRef, useState } from 'react';
import { apiUrl, parseJsonSafely } from './config';
import menuData from './menuData';
import { QRCodeSVG } from 'qrcode.react';

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function Admin({ onLogout }) {
  const [tableCount, setTableCount] = useState(3);
  const [orders, setOrders] = useState([]);
  const [billRequests, setBillRequests] = useState([]);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [selectedMonth, setSelectedMonth] = useState(
    getLocalDateString().slice(0, 7)
  );
  const [selectedYear, setSelectedYear] = useState(
    String(new Date().getFullYear())
  );

  // Selected bill for viewing and printing
  const [selectedBillId, setSelectedBillId] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState('');
  const [menuName, setMenuName] = useState('');
  const [menuMainCategory, setMenuMainCategory] = useState('');
  const [menuCategory, setMenuCategory] = useState('');
  const [menuPrice, setMenuPrice] = useState('');
  const [menuDescription, setMenuDescription] = useState('');
  const [menuImageUrl, setMenuImageUrl] = useState('');
  const [editingMenuId, setEditingMenuId] = useState(null);
  const [inventoryHistory, setInventoryHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState('');
  const [stockInputs, setStockInputs] = useState({});
  const refreshInFlight = useRef(false);

  async function fetchOrders() {
    const response = await fetch(apiUrl('/api/orders'), {
      cache: 'no-store'
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load orders');
    }

    setOrders(data);
  }

  async function fetchBills() {
    const response = await fetch(apiUrl('/api/bill-requests'), {
      cache: 'no-store'
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load bill requests');
    }

    setBillRequests(data);
  }

  async function updateBillStatus(billId, status) {
    try {
      const response = await fetch(
        apiUrl(`/api/bill-requests/${billId}`),
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status })
        }
      );

      const data = await parseJsonSafely(response);

      if (!response.ok) {
        throw new Error(data?.message || 'Failed to update bill');
      }

      await Promise.all([fetchOrders(), fetchBills()]);

      alert(`Bill status updated to ${status}`);
    } catch (error) {
      alert(error.message || 'Could not update bill status');
    }
  }
  // Cancel Order and Restore Stock
async function cancelOrder(orderId) {
  const confirmed = window.confirm(
    'Are you sure you want to cancel this order? Stock will be restored.'
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      apiUrl(`/api/orders/${encodeURIComponent(orderId)}/cancel`),
      {
        method: 'POST'
      }
    );

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(data?.message || 'Order cancellation failed');
    }

    alert('Order cancelled and stock restored successfully!');

    await Promise.all([
      refreshDashboard(),
      fetchInventory(),
      fetchInventoryHistory()
    ]);

  } catch (error) {
    alert(error.message || 'Could not cancel order');
  }
}
  async function fetchInventory() {
  const response = await fetch(apiUrl('/api/inventory'), {
    cache: 'no-store'
  });

  const data = await parseJsonSafely(response);

  if (!response.ok || !Array.isArray(data)) {
    throw new Error(data?.message || 'Could not load inventory');
  }

  setInventory(data);

  setStockInputs((prev) => {
    const next = { ...prev };

    data.forEach((item) => {
      if (next[item._id] === undefined) {
        next[item._id] = {
          stock: String(item.stock),
          lowStockLimit: String(item.lowStockLimit)
        };
      }
    });

    return next;
  });
}
const fetchInventoryHistory = async () => {
  try {
    const response = await fetch(apiUrl('/api/inventory-history'));
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to fetch stock history');
    }

    setInventoryHistory(Array.isArray(data) ? data : []);
    setHistoryError('');
  } catch (error) {
    console.error('Inventory history error:', error);
    setHistoryError('Unable to load stock history');
  }
};
// Fetch Menu Items
async function fetchMenuItems() {
  setMenuLoading(true);
  setMenuError('');

  try {
    const response = await fetch(apiUrl('/api/menu'), {
      cache: 'no-store'
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load menu items');
    }

    setMenuItems(data);
  } catch (error) {
    setMenuError(error.message || 'Could not load menu items');
  } finally {
    setMenuLoading(false);
  }
}
// Initialize Menu Items
async function initializeMenuItems() {
  try {
    const items = menuData.flatMap((group) =>
      group.items.map((item) => ({
        name: item.name,
        mainCategory: group.mainCategory,
        category: group.category,
        price: Number(item.price),
        description: item.description || ''
      }))
    );

    const response = await fetch(apiUrl('/api/menu/initialize'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ items })
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not initialize menu items');
    }

    setMenuItems(data);
  } catch (error) {
    setMenuError(error.message || 'Could not initialize menu items');
  }
}
// Add New Food Item
async function addMenuItem(item) {
  try {
    const response = await fetch(apiUrl('/api/menu'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(item)
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(data?.message || 'Could not add food item');
    }

    await Promise.all([
      fetchMenuItems(),
      fetchInventory()
    ]);

    alert('Food item added successfully!');
  } catch (error) {
    alert(error.message || 'Could not add food item');
  }
}
// Update Food Item
async function updateMenuItem(id, item) {
  try {
    const response = await fetch(apiUrl(`/api/menu/${id}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(item)
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(data?.message || 'Could not update food item');
    }

    await fetchMenuItems();

    alert('Food item updated successfully!');
  } catch (error) {
    alert(error.message || 'Could not update food item');
  }
}
// Delete Food Item
async function deleteMenuItem(id) {
  const confirmed = window.confirm(
    'Are you sure you want to delete this food item?'
  );

  if (!confirmed) return;

  try {
    const response = await fetch(apiUrl(`/api/menu/${id}`), {
      method: 'DELETE'
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(data?.message || 'Could not delete food item');
    }

    await fetchMenuItems();

    alert('Food item deleted successfully!');
  } catch (error) {
    alert(error.message || 'Could not delete food item');
  }
}
// Save Menu Item
async function handleMenuSubmit(event) {
  event.preventDefault();

  if (
    !menuName.trim() ||
    !menuMainCategory.trim() ||
    !menuCategory.trim() ||
    menuPrice === '' ||
    Number(menuPrice) < 0
  ) {
    alert('Please fill all required fields correctly.');
    return;
  }

  const item = {
  name: menuName.trim(),
  mainCategory: menuMainCategory.trim(),
  category: menuCategory.trim(),
  price: Number(menuPrice),
  description: menuDescription.trim(),
  imageUrl: menuImageUrl.trim()
};

  if (editingMenuId) {
    await updateMenuItem(editingMenuId, item);
  } else {
    await addMenuItem(item);
  }

  setMenuName('');
  setMenuMainCategory('');
  setMenuCategory('');
  setMenuPrice('');
  setMenuDescription('');
  setMenuImageUrl('');
  setEditingMenuId(null);
}
// Load Food Item for Editing
function handleEditMenuItem(item) {
  setEditingMenuId(item._id);
  setMenuName(item.name);
  setMenuMainCategory(item.mainCategory);
  setMenuCategory(item.category);
  setMenuPrice(String(item.price));
  setMenuDescription(item.description || '');
  setMenuImageUrl(item.imageUrl || '');

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}
async function initializeInventory() {
  setInventoryLoading(true);
  setInventoryError('');

  try {
    const items = menuData.flatMap((category) =>
      category.items.map((item) => ({
        name: item.name
      }))
    );

    const response = await fetch(apiUrl('/api/inventory/initialize'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ items })
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not initialize inventory');
    }

    setInventory(data);

    setStockInputs((prev) => {
      const next = { ...prev };

      data.forEach((item) => {
        next[item._id] = {
          stock: String(item.stock),
          lowStockLimit: String(item.lowStockLimit)
        };
      });

      return next;
    });
  } catch (error) {
    setInventoryError(error.message || 'Could not load inventory');
  } finally {
    setInventoryLoading(false);
  }
}
async function updateInventoryItem(item) {
  const values = stockInputs[item._id] || {};

  const stock = Number(values.stock);
  const lowStockLimit = Number(values.lowStockLimit);

  if (
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(lowStockLimit) ||
    lowStockLimit < 0
  ) {
    alert('Please enter valid stock numbers.');
    return;
  }

  try {
    const response = await fetch(apiUrl(`/api/inventory/${item._id}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ stock, lowStockLimit })
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(data?.message || 'Could not update stock');
    }

    setInventory((prev) =>
      prev.map((existingItem) =>
        existingItem._id === data._id ? data : existingItem
      )
    );

    alert(`${item.name} stock updated successfully!`);
  } catch (error) {
    alert(error.message || 'Could not update stock');
  }
}
  async function refreshDashboard() {
    if (refreshInFlight.current) return;

    refreshInFlight.current = true;

    try {
      await Promise.all([fetchOrders(), fetchBills()]);
      setError('');
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (fetchError) {
      console.log('Error refreshing admin dashboard:', fetchError);
      setError(fetchError.message || 'Could not connect to server');
    } finally {
      refreshInFlight.current = false;
    }
  }
  useEffect(() => {
  initializeInventory();
fetchInventoryHistory();
initializeMenuItems();

  const historyInterval = setInterval(() => {
    fetchInventoryHistory();
  }, 5000);

  return () => clearInterval(historyInterval);
}, []);

  useEffect(() => {
    refreshDashboard();

    const interval = setInterval(refreshDashboard, 3000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshDashboard();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', refreshDashboard);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', refreshDashboard);
    };
  }, []);

  // Overall Dashboard Calculations
  const totalOrders = orders.length;
  // Exclude Cancelled Orders from Sales
const activeOrders = orders.filter(
  (order) => order.status !== 'Cancelled'
);
  // Order Cancellation Report
const cancelledOrders = orders.filter(
  (order) => order.status === 'Cancelled'
);

const totalCancelledOrders = cancelledOrders.length;

  const totalRevenue = activeOrders.reduce(
  (total, order) => total + Number(order.totalAmount || 0),
  0
);

  const pendingOrders = orders.filter(
    (order) =>
      order.status === 'New Order' ||
      order.status === 'Preparing'
  ).length;

 const completedPayments = billRequests.filter(
  (bill) =>
    bill.status === 'Paid' &&
    activeOrders.some(
      (order) => String(order._id) === String(bill.orderId)
    )
);

  const paidRevenue = completedPayments.reduce(
    (total, bill) => total + Number(bill.totalAmount || 0),
    0
  );

  // Selected Date Sales Report
 const selectedOrders = activeOrders.filter((order) => {
  if (!order.createdAt) return false;

  const orderDate = new Date(order.createdAt);

  return (
    !Number.isNaN(orderDate.getTime()) &&
    getLocalDateString(orderDate) === selectedDate
  );
});

  const selectedRevenue = selectedOrders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0
  );

  const itemSales = {};

  selectedOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const name = item.name || 'Unknown Item';
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);

      if (!itemSales[name]) {
        itemSales[name] = { name, quantity: 0, revenue: 0 };
      }

      itemSales[name].quantity += quantity;
      itemSales[name].revenue += price * quantity;
    });
  });

  const itemSalesList = Object.values(itemSales).sort(
    (a, b) => b.quantity - a.quantity
  );

  const selectedTotalItems = itemSalesList.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const bestSellingItem = itemSalesList[0];

  // Selected Month Sales Report
  const selectedMonthOrders = activeOrders.filter((order) => {
  if (!order.createdAt) return false;

  const orderDate = new Date(order.createdAt);

  if (Number.isNaN(orderDate.getTime())) return false;

  const orderMonth = `${orderDate.getFullYear()}-${String(
    orderDate.getMonth() + 1
  ).padStart(2, '0')}`;

  return orderMonth === selectedMonth;
});

  const selectedMonthRevenue = selectedMonthOrders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0
  );

  const monthlyItemSales = {};

  selectedMonthOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const name = item.name || 'Unknown Item';
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);

      if (!monthlyItemSales[name]) {
        monthlyItemSales[name] = { name, quantity: 0, revenue: 0 };
      }

      monthlyItemSales[name].quantity += quantity;
      monthlyItemSales[name].revenue += price * quantity;
    });
  });

  const monthlyItemSalesList = Object.values(monthlyItemSales).sort(
    (a, b) => b.quantity - a.quantity
  );

  const monthlyTotalItems = monthlyItemSalesList.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const monthlyBestSellingItem = monthlyItemSalesList[0];

  // Yearly Sales Report
  const selectedYearOrders = activeOrders.filter((order) => {
  if (!order.createdAt) return false;

  const orderDate = new Date(order.createdAt);

  if (Number.isNaN(orderDate.getTime())) return false;

  return String(orderDate.getFullYear()) === selectedYear;
});

  const selectedYearRevenue = selectedYearOrders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0
  );

  const yearlyItemSales = {};

  selectedYearOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const name = item.name || 'Unknown Item';
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);

      if (!yearlyItemSales[name]) {
        yearlyItemSales[name] = { name, quantity: 0, revenue: 0 };
      }

      yearlyItemSales[name].quantity += quantity;
      yearlyItemSales[name].revenue += price * quantity;
    });
  });

  const yearlyItemSalesList = Object.values(yearlyItemSales).sort(
    (a, b) => b.quantity - a.quantity
  );

  const yearlyTotalItems = yearlyItemSalesList.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const yearlyBestSellingItem = yearlyItemSalesList[0];

  // Table Wise Orders
  const tableOrders = {};

  orders.forEach((order) => {
    const table = order.tableNumber;
    tableOrders[table] = (tableOrders[table] || 0) + 1;
  });

  const formattedSelectedDate = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString()
    : '';

  // Selected Bill Details
  const selectedBillRequest = billRequests.find(
    (bill) => String(bill._id) === String(selectedBillId)
  );

  const selectedBillOrder = selectedBillRequest
    ? orders.find(
        (order) =>
          String(order._id) === String(selectedBillRequest.orderId)
      )
    : null;

  // Demo GST Calculation
  const selectedBillSubtotal = selectedBillOrder
    ? (selectedBillOrder.items || []).reduce(
        (total, item) =>
          total +
          Number(item.price || 0) * Number(item.quantity || 0),
        0
      )
    : 0;

  const selectedCGST = selectedBillSubtotal * 0.025;
  const selectedSGST = selectedBillSubtotal * 0.025;

  const selectedBillGrandTotal =
    selectedBillSubtotal + selectedCGST + selectedSGST;

  return (
    <div className="admin-dashboard">
      <h1>Admin Dashboard</h1>
      <div className="qr-section">
  <h2>Table QR Codes</h2>
  <div className="table-count-control">
  <label htmlFor="tableCount">Total Tables:</label>

  <input
    id="tableCount"
    type="number"
    min="1"
    max="100"
    value={tableCount}
    onChange={(e) => {
      const value = Number(e.target.value);
      if (value >= 1 && value <= 100) {
        setTableCount(value);
      }
    }}
  />
</div>

  <div className="qr-list">
    {Array.from({ length: tableCount }, (_, index) => index + 1).map((number) => {
      const qrUrl = `${window.location.origin}/?table=${number}`;

      return (
        <div className="qr-card" key={number}>
          <h3>Table {number}</h3>

          <QRCodeSVG
            value={qrUrl}
            size={150}
            aria-label={`Table ${number} QR Code`}
          />
        </div>
      );
    })}
  </div>
</div>

      <button
        onClick={onLogout}
        style={{
          padding: '10px 20px',
          background: '#dc2626',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          marginBottom: '20px'
        }}
      >
        Logout
      </button>

      <p>Hotel Management System Overview</p>

      {lastUpdated && (
        <p className="sync-status">
          Auto-refreshing every 3s (Last synced: {lastUpdated})
        </p>
      )}

      {error && (
        <p className="error-banner">Connection issue: {error}</p>
      )}

      {/* Overall Dashboard Cards */}
      <div style={statsGridStyle}>
        <div style={cardStyle}>
          <h3>Total Orders</h3>
          <h1>{totalOrders}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Total Order Amount</h3>
          <h1>₹{totalRevenue}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Pending Orders</h3>
          <h1>{pendingOrders}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Completed Payments</h3>
          <h1>{completedPayments.length}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Paid Revenue</h3>
          <h1>₹{paidRevenue}</h1>
        </div>
      </div>

      
{/* Date Sales Report */}
<div className="admin-report-section">

  <h2 className="admin-section-title">Sales Report</h2>

  <div className="admin-date-card">
    <label htmlFor="sales-date">Select Date</label>

    <input
      id="sales-date"
      type="date"
      value={selectedDate}
      max={getLocalDateString()}
      onChange={(e) => setSelectedDate(e.target.value)}
    />

    <button
      onClick={() => setSelectedDate(getLocalDateString())}
      className="admin-today-btn"
    >
      Today
    </button>
  </div>

  <h3 className="admin-report-date">
    Sales Report for: {formattedSelectedDate}
  </h3>

  
<div className="admin-stats-grid admin-sales-summary">

  <div className="admin-stat-card sales-orders-card">
    <span>Selected Date Orders</span>
    <h2>{selectedOrders.length}</h2>
    <small>Total Orders</small>
  </div>

  <div className="admin-stat-card sales-items-card">
    <span>Items Sold</span>
    <h2>{selectedTotalItems}</h2>
    <small>Total Items Sold</small>
  </div>

  <div className="admin-stat-card sales-revenue-card">
    <span>Order Amount</span>
    <h2>₹{selectedRevenue}</h2>
    <small>Selected Date Revenue</small>
  </div>

  <div className="admin-stat-card sales-best-card">
    <span>Best Selling Item</span>
    <h2>
      {bestSellingItem ? bestSellingItem.name : 'No Sales Yet'}
    </h2>
    {bestSellingItem && (
      <small>Sold: {bestSellingItem.quantity} Items</small>
    )}
  </div>

</div>
  {/* Date Wise Item Sales Table */}
  <h2 className="admin-section-title">
    Item Wise Sales
  </h2>

  {itemSalesList.length === 0 ? (
    <p className="admin-no-sales">
      No sales recorded for this date.
    </p>
  ) : (
    <div className="admin-table-wrapper">
      <table className="admin-sales-table">
        <thead>
          <tr>
            <th>Item Name</th>
            <th>Quantity Sold</th>
            <th>Total Amount</th>
          </tr>
        </thead>

        <tbody>
          {itemSalesList.map((item) => (
            <tr key={item.name}>
              <td>{item.name}</td>
              <td>{item.quantity}</td>
              <td>₹{item.revenue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}

</div>

      
{/* Monthly Sales Report */}
<div className="admin-report-section">

  <h2 className="admin-section-title">
    Monthly Sales Report
  </h2>

  <div className="admin-date-card">
    <label htmlFor="sales-month">Select Month</label>

    <input
      id="sales-month"
      type="month"
      value={selectedMonth}
      max={getLocalDateString().slice(0, 7)}
      onChange={(e) => setSelectedMonth(e.target.value)}
    />
  </div>

  <div className="admin-stats-grid">

    <div className="admin-stat-card">
      <span>Monthly Orders</span>
      <h2>{selectedMonthOrders.length}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Monthly Items Sold</span>
      <h2>{monthlyTotalItems}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Monthly Order Amount</span>
      <h2>₹{selectedMonthRevenue}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Monthly Best Selling Item</span>
      <h2>
        {monthlyBestSellingItem
          ? monthlyBestSellingItem.name
          : 'No Sales Yet'}
      </h2>

      {monthlyBestSellingItem && (
        <p>Sold: {monthlyBestSellingItem.quantity}</p>
      )}
    </div>

  </div>

  <h2 className="admin-section-title">
    Monthly Item Wise Sales
  </h2>

  {monthlyItemSalesList.length === 0 ? (
    <p className="admin-no-sales">
      No sales recorded for this month.
    </p>
  ) : (
    <div className="admin-table-wrapper">

      <table className="admin-sales-table">

        <thead>
          <tr>
            <th>Item Name</th>
            <th>Quantity Sold</th>
            <th>Total Amount</th>
          </tr>
        </thead>

        <tbody>
          {monthlyItemSalesList.map((item) => (
            <tr key={item.name}>
              <td>{item.name}</td>
              <td>{item.quantity}</td>
              <td>₹{item.revenue}</td>
            </tr>
          ))}
        </tbody>

      </table>

    </div>
  )}

</div>


      
{/* Yearly Sales Report */}
<div className="admin-report-section">

  <h2 className="admin-section-title">
    Yearly Sales Report
  </h2>

  <div className="admin-date-card">
    <label htmlFor="sales-year">Select Year</label>

    <input
      id="sales-year"
      type="number"
      min="2000"
      max={new Date().getFullYear()}
      value={selectedYear}
      onChange={(e) => setSelectedYear(e.target.value)}
    />
  </div>

  <div className="admin-stats-grid">

    <div className="admin-stat-card">
      <span>Yearly Orders</span>
      <h2>{selectedYearOrders.length}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Yearly Items Sold</span>
      <h2>{yearlyTotalItems}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Yearly Order Amount</span>
      <h2>₹{selectedYearRevenue}</h2>
    </div>

    <div className="admin-stat-card">
      <span>Best Selling Item</span>
      <h2>
        {yearlyBestSellingItem
          ? `${yearlyBestSellingItem.name} (${yearlyBestSellingItem.quantity})`
          : 'No Sales'}
      </h2>
    </div>

  </div>

  <h2 className="admin-section-title">
    Yearly Item-wise Sales
  </h2>

  <div className="admin-table-wrapper">

    <table className="admin-sales-table">

      <thead>
        <tr>
          <th>Item Name</th>
          <th>Quantity Sold</th>
          <th>Revenue</th>
        </tr>
      </thead>

      <tbody>
        {yearlyItemSalesList.length > 0 ? (
          yearlyItemSalesList.map((item) => (
            <tr key={item.name}>
              <td>{item.name}</td>
              <td>{item.quantity}</td>
              <td>₹{item.revenue}</td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="3">
              No sales recorded for this year.
            </td>
          </tr>
        )}
      </tbody>

    </table>

  </div>

</div>

      

      
{/* Order Cancellation Report */}
<div className="admin-report-section">

  <h2 className="admin-section-title">
    Order Cancellation Report
  </h2>

  <div className="admin-stats-grid admin-cancelled-grid">

    <div className="admin-stat-card admin-cancelled-stat">
      <span>Total Cancelled Orders</span>
      <h2>{totalCancelledOrders}</h2>
    </div>

  </div>

  {cancelledOrders.length === 0 ? (
    <p className="admin-no-sales">
      No cancelled orders available.
    </p>
  ) : (
    <div className="admin-table-wrapper">

      <table className="admin-sales-table admin-cancellation-table">

        <thead>
          <tr>
            <th>Order ID</th>
            <th>Table Number</th>
            <th>Cancelled Items</th>
            <th>Total Amount</th>
            <th>Cancellation Status</th>
            <th>Cancellation Date &amp; Time</th>
          </tr>
        </thead>

        <tbody>
          {cancelledOrders.map((order) => (
            <tr key={order._id}>

              <td className="admin-order-id">
                {order._id}
              </td>

              <td>{order.tableNumber}</td>

              <td className="admin-order-items">
                {(order.items || []).map((item, index) => (
                  <div key={index}>
                    {item.name} × {item.quantity}
                  </div>
                ))}
              </td>

              <td className="admin-order-total">
                ₹{order.totalAmount}
              </td>

              <td>
                <span className="admin-order-status cancelled">
                  Cancelled
                </span>
              </td>

              <td className="admin-cancellation-date">
                {order.cancelledAt
                  ? new Date(order.cancelledAt).toLocaleString('en-IN')
                  : 'Not Available'}
              </td>

            </tr>
          ))}
        </tbody>

      </table>

    </div>
  )}

</div>


      
{/* All Customer Orders */}
<div className="admin-report-section">

  <h2 className="admin-section-title">
    All Customer Orders
  </h2>

  {orders.length === 0 ? (
    <p className="admin-no-sales">
      No orders available.
    </p>
  ) : (
    <div className="admin-table-wrapper">

      <table className="admin-sales-table admin-orders-table">

        <thead>
          <tr>
            <th>Order ID</th>
            <th>Table</th>
            <th>Items</th>
            <th>Total</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {orders.map((order) => (
            <tr key={order._id}>

              <td className="admin-order-id">
                {order._id}
              </td>

              <td>
                {order.tableNumber}
              </td>

              <td className="admin-order-items">
                {(order.items || []).map((item, index) => (
                  <div key={index}>
                    {item.name} × {item.quantity}
                  </div>
                ))}
              </td>

              <td className="admin-order-total">
                ₹{order.totalAmount}
              </td>

              <td>
                <span
                  className={`admin-order-status ${order.status.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  {order.status}
                </span>
              </td>

              <td>
                {order.status !== 'Cancelled' ? (
                  <button
                    onClick={() => cancelOrder(order._id)}
                    className="admin-cancel-btn"
                  >
                    Cancel Order
                  </button>
                ) : (
                  <strong className="admin-cancelled-text">
                    Cancelled
                  </strong>
                )}
              </td>

            </tr>
          ))}
        </tbody>

      </table>

    </div>
  )}

</div>


      {/* Table Wise Orders */}
      <h2 style={{ marginTop: '35px' }}>Table Wise Orders</h2>

      {Object.keys(tableOrders).length === 0 ? (
        <p>No table orders available.</p>
      ) : (
        Object.entries(tableOrders).map(([table, count]) => (
          <div key={table} style={cardStyle}>
            <h3>Table {table}</h3>
            <p>Total Orders: {count}</p>
          </div>
        ))
      )}

      {/* Payment Details */}
      <h2 className="admin-section-title">Payment Details</h2>

      {billRequests.length === 0 ? (
        <p>No payment requests available.</p>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-payment-table">
            <thead>
              <tr>
                <th>Table</th>
                <th>Order ID</th>
                <th>Amount</th>
                <th>Bill Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {billRequests.map((bill) => (
                <tr key={bill._id}>
                  <td>{bill.tableNumber}</td>
                  <td>{bill.orderId}</td>
                  <td>₹{bill.totalAmount}</td>
                  <td>{bill.status}</td>
                  <td>
                    {bill.status === 'Pending' && (
                      <button
                        onClick={() =>
                          updateBillStatus(bill._id, 'Bill Generated')
                        }
                        style={{
                          ...buttonStyle,
                          background: '#2563eb',
                          color: 'white'
                        }}
                      >
                        Generate Bill
                      </button>
                    )}

                    {bill.status === 'Bill Generated' && (
                      <button
                        onClick={() =>
                          updateBillStatus(bill._id, 'Paid')
                        }
                        style={{
                          ...buttonStyle,
                          background: '#16a34a',
                          color: 'white'
                        }}
                      >
                        Mark as Paid
                      </button>
                    )}

                    {bill.status === 'Paid' && (
                      <span style={{ color: '#16a34a', fontWeight: 'bold' }}>
                        Payment Completed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* Menu Management */}
<div className="admin-section">
  <h2 className="admin-section-title">Menu Management</h2>

  <form className="admin-menu-form" onSubmit={handleMenuSubmit}>
    <input
      type="text"
      placeholder="Food Name"
      value={menuName}
      onChange={(e) => setMenuName(e.target.value)}
      disabled={Boolean(editingMenuId)}
      required
    />

    <input
      type="text"
      placeholder="Main Category"
      value={menuMainCategory}
      onChange={(e) => setMenuMainCategory(e.target.value)}
      required
    />

    <input
      type="text"
      placeholder="Category"
      value={menuCategory}
      onChange={(e) => setMenuCategory(e.target.value)}
      required
    />

    <input
      type="number"
      placeholder="Price"
      min="0"
      step="0.01"
      value={menuPrice}
      onChange={(e) => setMenuPrice(e.target.value)}
      required
    />

    <textarea
      placeholder="Food Description"
      value={menuDescription}
      onChange={(e) => setMenuDescription(e.target.value)}
    />
    <input
  type="text"
  placeholder="Food Image URL"
  value={menuImageUrl}
  onChange={(e) => setMenuImageUrl(e.target.value)}
/>

    <button type="submit">
      {editingMenuId ? 'Update Food Item' : 'Add Food Item'}
    </button>

    {editingMenuId && (
      <button
        type="button"
        onClick={() => {
          setEditingMenuId(null);
          setMenuName('');
          setMenuMainCategory('');
          setMenuCategory('');
          setMenuPrice('');
          setMenuDescription('');
          setMenuImageUrl('');
        }}
      >
        Cancel Edit
      </button>
    )}
  </form>

  {menuLoading && <p>Loading menu items...</p>}
  {menuError && <p>{menuError}</p>}

  <h3 className="admin-menu-subtitle">Food Items</h3>

  {menuItems.length === 0 && !menuLoading ? (
    <p>No menu items found.</p>
  ) : (
    <div className="admin-menu-table-wrapper">
  <table className="admin-menu-table">
      <thead>
        <tr>
          <th>Food Name</th>
          <th>Main Category</th>
          <th>Category</th>
          <th>Price</th>
          <th>Description</th>
          <th>Image</th>
          <th>Actions</th>
        </tr>
      </thead>

      <tbody>
        {menuItems.map((item) => (
          <tr key={item._id}>
            <td>{item.name}</td>
            <td>{item.mainCategory}</td>
            <td>{item.category}</td>
            <td>₹{item.price}</td>
            <td>{item.description}</td>
            <td>
  {item.imageUrl ? (
    <img
      src={item.imageUrl}
      alt={item.name}
      style={{ width: '70px', height: '60px', objectFit: 'cover' }}
    />
  ) : (
    'No Image'
  )}
</td>
            
            <td>
              <button
                type="button"
                onClick={() => handleEditMenuItem(item)}
              >
                Edit
              </button>

              <button
                type="button"
                onClick={() => deleteMenuItem(item._id)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
       </tbody>
    </table>
    </div>
  )}
</div>
      {/* Inventory / Stock Management */}
<h2 style={{ marginTop: '35px' }}>Inventory / Stock Management</h2>

<div style={statsGridStyle}>
  <div style={cardStyle}>
    <h3>Total Food Items</h3>
    <h1>{inventory.length}</h1>
  </div>

  <div style={cardStyle}>
    <h3>Low Stock Items</h3>
    <h1 style={{ color: '#d97706' }}>
      {inventory.filter(
        (item) => item.stock > 0 && item.stock <= item.lowStockLimit
      ).length}
    </h1>
  </div>

  <div style={cardStyle}>
    <h3>Out of Stock</h3>
    <h1 style={{ color: '#dc2626' }}>
      {inventory.filter((item) => item.stock === 0).length}
    </h1>
  </div>
</div>

{inventoryLoading && <p>Loading inventory...</p>}

{inventoryError && (
  <p style={{ color: 'red' }}>{inventoryError}</p>
)}

{!inventoryLoading && inventory.length > 0 && (
  <div style={{ overflowX: 'auto' }}>
    <table style={tableStyle}>
      <thead>
        <tr>
          <th>Food Item</th>
          <th>Current Stock</th>
          <th>Low Stock Limit</th>
          <th>Status</th>
          <th>Action</th>
        </tr>
      </thead>

      <tbody>
        {inventory.map((item) => {
          const values = stockInputs[item._id] || {
            stock: String(item.stock),
            lowStockLimit: String(item.lowStockLimit)
          };

          const status =
            item.stock === 0
              ? 'Out of Stock'
              : item.stock <= item.lowStockLimit
              ? 'Low Stock'
              : 'In Stock';

          return (
            <tr key={item._id}>
              <td>{item.name}</td>

              <td>
                <input
                  type="number"
                  min="0"
                  value={values.stock}
                  onChange={(e) =>
                    setStockInputs((prev) => ({
                      ...prev,
                      [item._id]: {
                        ...values,
                        stock: e.target.value
                      }
                    }))
                  }
                  style={{ ...inputStyle, width: '100px' }}
                />
              </td>

              <td>
                <input
                  type="number"
                  min="0"
                  value={values.lowStockLimit}
                  onChange={(e) =>
                    setStockInputs((prev) => ({
                      ...prev,
                      [item._id]: {
                        ...values,
                        lowStockLimit: e.target.value
                      }
                    }))
                  }
                  style={{ ...inputStyle, width: '100px' }}
                />
              </td>

              <td>
                <strong
                  style={{
                    color:
                      status === 'Out of Stock'
                        ? '#dc2626'
                        : status === 'Low Stock'
                        ? '#d97706'
                        : '#16a34a'
                  }}
                >
                  {status}
                </strong>
              </td>

              <td>
                <button
                  onClick={() => updateInventoryItem(item)}
                  style={{
                    ...buttonStyle,
                    background: '#16a34a',
                    color: 'white'
                  }}
                >
                  Update Stock
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
)}

{!inventoryLoading && inventory.length === 0 && !inventoryError && (
  <p>No inventory items found.</p>
)}
      {/* Inventory Stock History */}
      <h2 style={{ marginTop: '35px' }}>Stock History</h2>

      {historyError && (
        <p style={{ color: 'red' }}>{historyError}</p>
      )}

      {inventoryHistory.length === 0 ? (
        <p>No stock history available yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Action</th>
                <th>Previous Stock</th>
                <th>Changed Quantity</th>
                <th>New Stock</th>
                <th>Order ID</th>
                <th>Date & Time</th>
              </tr>
            </thead>

            <tbody>
              {inventoryHistory.map((entry) => (
                <tr key={entry._id}>
                  <td>{entry.itemName}</td>
                  <td>{entry.action}</td>
                  <td>{entry.previousStock}</td>
                  <td>{entry.changedQuantity}</td>
                  <td>{entry.newStock}</td>
                  <td>{entry.orderId || '—'}</td>
                  <td>
                    {entry.createdAt
                      ? new Date(entry.createdAt).toLocaleString('en-IN')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* Bill History */}
      <h2 style={{ marginTop: '35px' }}>Customer Bill History</h2>

      <div style={cardStyle}>
        <h3>Total Bills: {billRequests.length}</h3>
        <h3>
          Paid Bills: {completedPayments.length}
        </h3>
      </div>

      {billRequests.length === 0 ? (
        <p>No bill history available.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th>Bill Number</th>
                <th>Table</th>
                <th>Order ID</th>
                <th>Amount</th>
                <th>Payment Status</th>
                <th>Bill Action</th>
              </tr>
            </thead>

            <tbody>
              {billRequests.map((bill) => (
                <tr key={bill._id}>
                  <td>{bill._id}</td>
                  <td>{bill.tableNumber}</td>
                  <td>{bill.orderId}</td>
                  <td>₹{bill.totalAmount}</td>
                  <td>{bill.status}</td>
                  <td>
                    {bill.status === 'Bill Generated' ||
                    bill.status === 'Paid' ? (
                      <button
                        onClick={() => {
                          setSelectedBillId(bill._id);
                        }}
                        style={{
                          ...buttonStyle,
                          background: '#2563eb',
                          color: 'white'
                        }}
                      >
                        View Bill
                      </button>
                    ) : (
                      <span>Waiting for bill generation</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Bill Preview */}
      {selectedBillId && (
        <div style={{ marginTop: '35px' }}>
          <h2>Selected Customer Bill</h2>

          {selectedBillOrder ? (
            <div className="bill-details">
              <div className="bill-header">
                <h1>RESTAURANT MANAGEMENT SYSTEM</h1>
                <p>Thank you for dining with us!</p>
                <h2>DEMO INVOICE</h2>
                <p>DEMO BILL - NOT A TAX INVOICE</p>
              </div>

              <hr />

              <div className="bill-info">
                <p>
                  <strong>Bill Number:</strong>{' '}
                  {selectedBillRequest?._id}
                </p>

                <p>
                  <strong>Order ID:</strong>{' '}
                  {selectedBillOrder._id}
                </p>

                <p>
                  <strong>Table Number:</strong>{' '}
                  {selectedBillOrder.tableNumber}
                </p>

                <p>
                  <strong>Date & Time:</strong>{' '}
                  {selectedBillOrder.createdAt
                    ? new Date(selectedBillOrder.createdAt).toLocaleString('en-IN')
                    : 'Not Available'}
                </p>
              </div>

              <hr />

              <h3>Order Details</h3>

              <div className="bill-table-wrapper">
                <table className="bill-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Qty</th>
                      <th>Rate</th>
                      <th>Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(selectedBillOrder.items || []).map((item, index) => (
                      <tr key={index}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>₹{Number(item.price || 0).toFixed(2)}</td>
                        <td>
                          ₹{(
                            Number(item.price || 0) *
                            Number(item.quantity || 0)
                          ).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <hr />

              <div className="bill-total">
                <p>
                  <strong>Subtotal:</strong>{' '}
                  ₹{selectedBillSubtotal.toFixed(2)}
                </p>

                <p>
                  <strong>Discount:</strong> ₹0.00
                </p>

                <p>
                  <strong>Taxable Amount:</strong>{' '}
                  ₹{selectedBillSubtotal.toFixed(2)}
                </p>

                <p>
                  <strong>CGST (2.5%):</strong>{' '}
                  ₹{selectedCGST.toFixed(2)}
                </p>

                <p>
                  <strong>SGST (2.5%):</strong>{' '}
                  ₹{selectedSGST.toFixed(2)}
                </p>

                <hr />

                <h2>
                  Grand Total: ₹{selectedBillGrandTotal.toFixed(2)}
                </h2>
              </div>

              <hr />

              <div className="bill-payment">
                <h3>
                  Payment Status: {selectedBillRequest?.status}
                </h3>

                <p>
                  <strong>Paid Amount:</strong>{' '}
                  ₹{selectedBillRequest?.status === 'Paid'
                    ? selectedBillGrandTotal.toFixed(2)
                    : '0.00'}
                </p>

                <p>
                  <strong>Balance:</strong>{' '}
                  ₹{selectedBillRequest?.status === 'Paid'
                    ? '0.00'
                    : selectedBillGrandTotal.toFixed(2)}
                </p>
              </div>

              <p className="bill-thankyou">
                Thank You! Visit Again.
              </p>

              <button
                className="confirm-button no-print"
                onClick={() => window.print()}
              >
                Print / Download PDF
              </button>

              <button
                className="no-print"
                onClick={() => setSelectedBillId(null)}
                style={{
                  ...buttonStyle,
                  background: '#dc2626',
                  marginLeft: '10px'
                }}
              >
                Close Bill
              </button>
            </div>
          ) : (
            <div style={cardStyle}>
              <p>
                Order details could not be found for this bill.
              </p>

              <button
                onClick={() => setSelectedBillId(null)}
                style={buttonStyle}
              >
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const cardStyle = {
  background: 'white',
  padding: '20px',
  borderRadius: '10px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  marginBottom: '15px'
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  background: 'white',
  marginTop: '15px'
};

const statsGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '20px',
  marginTop: '20px'
};

const inputStyle = {
  display: 'block',
  padding: '10px',
  fontSize: '16px',
  border: '1px solid #ccc',
  borderRadius: '6px',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: '10px'
};

const buttonStyle = {
  marginTop: '12px',
  padding: '9px 15px',
  background: '#2563eb',
  color: 'white',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer'
};

export default Admin;