
import { useEffect, useRef, useState } from 'react';
import { apiUrl, parseJsonSafely } from './config';

function Admin({ onLogout }) {
  const [orders, setOrders] = useState([]);
  const [billRequests, setBillRequests] = useState([]);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const refreshInFlight = useRef(false);

  // Fetch Orders
  async function fetchOrders() {
    const response = await fetch(apiUrl('/api/orders'), { cache: 'no-store' });
    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load orders');
    }

    setOrders(data);
  }

  // Fetch Bill Requests
  async function fetchBills() {
    const response = await fetch(apiUrl('/api/bill-requests'), { cache: 'no-store' });
    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load bill requests');
    }

    setBillRequests(data);
  }

  // Refresh both lists safely without overlapping requests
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

  // Auto Refresh Every 3 Seconds and on Tab Focus / Reconnect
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

  // Dashboard Calculations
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

  // Table Wise Orders
  const tableOrders = {};

  orders.forEach((order) => {
    const table = order.tableNumber;
    tableOrders[table] = (tableOrders[table] || 0) + 1;
  });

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

      {/* Logout Button */}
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
        <p className="sync-status">Auto-refreshing every 3s (Last synced: {lastUpdated})</p>
      )}
      {error && (
        <p className="error-banner">Connection issue: {error}</p>
      )}

      {/* Dashboard Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '20px',
          marginTop: '25px'
        }}
      >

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

      {/* All Orders */}
      <h2 style={{ marginTop: '35px' }}>
        All Customer Orders
      </h2>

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
      <h2 style={{ marginTop: '35px' }}>
        Table Wise Orders
      </h2>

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
      <h2 style={{ marginTop: '35px' }}>
        Payment Details
      </h2>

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
              </tr>
            </thead>

            <tbody>
              {billRequests.map((bill) => (
                <tr key={bill._id}>
                  <td>{bill.tableNumber}</td>
                  <td>{bill.orderId}</td>
                  <td>₹{bill.totalAmount}</td>
                  <td>{bill.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}

// Dashboard Card Style
const cardStyle = {
  background: 'white',
  padding: '20px',
  borderRadius: '10px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  marginBottom: '15px'
};

// Table Style
const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  background: 'white',
  marginTop: '15px'
};

export default Admin;