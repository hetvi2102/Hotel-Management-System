
import { useEffect, useRef, useState } from 'react';
import { apiUrl, parseJsonSafely } from './config';

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function Admin({ onLogout }) {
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

  const totalRevenue = orders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0
  );

  const pendingOrders = orders.filter(
    (order) =>
      order.status === 'New Order' ||
      order.status === 'Preparing'
  ).length;

  const completedPayments = billRequests.filter(
    (bill) => bill.status === 'Paid'
  );

  const paidRevenue = completedPayments.reduce(
    (total, bill) => total + Number(bill.totalAmount || 0),
    0
  );

  // Selected Date Sales Report
  const selectedOrders = orders.filter((order) => {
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
  const selectedMonthOrders = orders.filter((order) => {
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
  const selectedYearOrders = orders.filter((order) => {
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

  return (
    <div
      style={{
        padding: '25px',
        fontFamily: 'Arial',
        background: '#f4f6f9',
        minHeight: '100vh'
      }}
    >
      <h1>Admin Dashboard</h1>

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
      <h2 style={{ marginTop: '35px' }}>Sales Report</h2>

      <div style={{ ...cardStyle, maxWidth: '350px' }}>
        <label htmlFor="sales-date">Select Date:</label>

        <input
          id="sales-date"
          type="date"
          value={selectedDate}
          max={getLocalDateString()}
          onChange={(e) => setSelectedDate(e.target.value)}
          style={inputStyle}
        />

        <button
          onClick={() => setSelectedDate(getLocalDateString())}
          style={buttonStyle}
        >
          Today
        </button>
      </div>

      <h3>Sales Report for: {formattedSelectedDate}</h3>

      <div style={statsGridStyle}>
        <div style={cardStyle}>
          <h3>Selected Date Orders</h3>
          <h1>{selectedOrders.length}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Items Sold</h3>
          <h1>{selectedTotalItems}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Order Amount</h3>
          <h1>₹{selectedRevenue}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Best Selling Item</h3>
          <h2>{bestSellingItem ? bestSellingItem.name : 'No Sales Yet'}</h2>
          {bestSellingItem && <p>Sold: {bestSellingItem.quantity}</p>}
        </div>
      </div>

      <h2 style={{ marginTop: '35px' }}>Item Wise Sales</h2>

      {itemSalesList.length === 0 ? (
        <p>No sales recorded for this date.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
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

      {/* Monthly Sales Report */}
      <h2 style={{ marginTop: '35px' }}>Monthly Sales Report</h2>

      <div style={{ ...cardStyle, maxWidth: '350px' }}>
        <label htmlFor="sales-month">Select Month:</label>
        <input
          id="sales-month"
          type="month"
          value={selectedMonth}
          max={getLocalDateString().slice(0, 7)}
          onChange={(e) => setSelectedMonth(e.target.value)}
          style={inputStyle}
        />
      </div>

      <div style={statsGridStyle}>
        <div style={cardStyle}>
          <h3>Monthly Orders</h3>
          <h1>{selectedMonthOrders.length}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Monthly Items Sold</h3>
          <h1>{monthlyTotalItems}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Monthly Order Amount</h3>
          <h1>₹{selectedMonthRevenue}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Monthly Best Selling Item</h3>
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

      <h3>Monthly Item Wise Sales</h3>

      {monthlyItemSalesList.length === 0 ? (
        <p>No sales recorded for this month.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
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

      {/* Yearly Sales Report */}
      <h2 style={{ marginTop: '35px' }}>Yearly Sales Report</h2>

      <div style={{ ...cardStyle, maxWidth: '350px' }}>
        <label htmlFor="sales-year">Select Year:</label>
        <input
          id="sales-year"
          type="number"
          min="2000"
          max={new Date().getFullYear()}
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          style={inputStyle}
        />
      </div>

      <div style={statsGridStyle}>
        <div style={cardStyle}>
          <h3>Yearly Orders</h3>
          <h1>{selectedYearOrders.length}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Yearly Items Sold</h3>
          <h1>{yearlyTotalItems}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Yearly Order Amount</h3>
          <h1>₹{selectedYearRevenue}</h1>
        </div>

        <div style={cardStyle}>
          <h3>Best Selling Item</h3>
          <h2>
            {yearlyBestSellingItem
              ? `${yearlyBestSellingItem.name} (${yearlyBestSellingItem.quantity})`
              : 'No Sales'}
          </h2>
        </div>
      </div>

      <h3>Yearly Item-wise Sales</h3>

      <div style={{ overflowX: 'auto' }}>
        <table style={tableStyle}>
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
                <td colSpan="3">No sales recorded for this year.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* All Customer Orders */}
      <h2 style={{ marginTop: '35px' }}>All Customer Orders</h2>

      {orders.length === 0 ? (
        <p>No orders available.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Table</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td>{order._id}</td>
                  <td>{order.tableNumber}</td>
                  <td>
                    {(order.items || []).map((item, index) => (
                      <div key={index}>
                        {item.name} × {item.quantity}
                      </div>
                    ))}
                  </td>
                  <td>₹{order.totalAmount}</td>
                  <td>{order.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
      <h2 style={{ marginTop: '35px' }}>Payment Details</h2>

      {billRequests.length === 0 ? (
        <p>No payment requests available.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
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
