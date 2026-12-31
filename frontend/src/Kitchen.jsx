
import { useEffect, useRef, useState } from 'react';
import { apiUrl, parseJsonSafely } from './config';

function Kitchen() {
  const [orders, setOrders] = useState([]);
  const [billRequests, setBillRequests] = useState([]);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const refreshInFlight = useRef(false);

  // Fetch All Orders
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

  // Fetch Bill Requests
  async function fetchBillRequests() {
    const response = await fetch(apiUrl('/api/bill-requests'), {
      cache: 'no-store'
    });

    const data = await parseJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data?.message || 'Could not load bill requests');
    }

    setBillRequests(data);
  }

  // Refresh both lists safely without overlapping requests
  async function refreshKitchen() {
    if (refreshInFlight.current) return;

    refreshInFlight.current = true;

    try {
      await Promise.all([
        fetchOrders(),
        fetchBillRequests()
      ]);

      setError('');
      setLastUpdated(new Date().toLocaleTimeString());

    } catch (fetchError) {
      console.log('Error refreshing kitchen display:', fetchError);
      setError(fetchError.message || 'Could not connect to server');

    } finally {
      refreshInFlight.current = false;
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

      await refreshKitchen();

    } catch (cancelError) {
      alert('Could not cancel order: ' + cancelError.message);
    }
  }

  // Update Order Status
  async function updateStatus(orderId, newStatus) {
    try {
      const response = await fetch(
        apiUrl(`/api/orders/${encodeURIComponent(orderId)}`),
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: newStatus
          })
        }
      );

      const errorData = await parseJsonSafely(response);

      if (!response.ok) {
        throw new Error(errorData?.message || 'Status update failed');
      }

      await fetchOrders();

      setError('');
      setLastUpdated(new Date().toLocaleTimeString());

    } catch (updateError) {
      console.log('Order Update Error:', updateError);
      alert('Could not update order status: ' + updateError.message);
    }
  }

  // Update Bill Status
  async function updateBillStatus(requestId, newStatus) {
    try {
      const response = await fetch(
        apiUrl(`/api/bill-requests/${encodeURIComponent(requestId)}`),
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: newStatus
          })
        }
      );

      const errorData = await parseJsonSafely(response);

      if (!response.ok) {
        throw new Error(errorData?.message || 'Bill status update failed');
      }

      await fetchBillRequests();

      setError('');
      setLastUpdated(new Date().toLocaleTimeString());

    } catch (updateError) {
      console.log('Bill Update Error:', updateError);
      alert('Could not update bill status: ' + updateError.message);
    }
  }

  // Automatically Refresh Every 3 Seconds
  // and on Tab Focus / Reconnect
  useEffect(() => {
    refreshKitchen();

    const interval = setInterval(refreshKitchen, 3000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshKitchen();
      }
    };

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );

    window.addEventListener('online', refreshKitchen);

    return () => {
      clearInterval(interval);

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );

      window.removeEventListener('online', refreshKitchen);
    };
  }, []);

  return (
    <div style={{ padding: '25px' }}>

      <h1>Kitchen Display System</h1>

      {lastUpdated && (
        <p className="sync-status">
          Auto-refreshing every 3s (Last synced: {lastUpdated})
        </p>
      )}

      {error && (
        <p className="error-banner">
          Connection issue: {error}
        </p>
      )}

      {/* Customer Orders */}
      <h2>New Customer Orders</h2>

      {orders.length === 0 ? (
        <p>No orders received yet.</p>
      ) : (
        orders.map((order) => (
          <div
            key={order._id}
            style={{
              border: '2px solid #ccc',
              padding: '15px',
              marginBottom: '15px',
              borderRadius: '10px'
            }}
          >
            <h2>Table Number: {order.tableNumber}</h2>
            <h2 style={{ color: '#c99b52' }}>
  Token Number: {String(order.tokenNumber ?? 'N/A').padStart(3, '0')}
</h2>

            <p>Order ID: {order._id}</p>

            {(order.items || []).map((item, index) => (
              <p key={index}>
                {item.name} × {item.quantity}
              </p>
            ))}

            <h3>Total: ₹{order.totalAmount}</h3>

            <h3>Status: {order.status}</h3>

            {order.status === 'New Order' && (
              <button
                onClick={() =>
                  updateStatus(order._id, 'Preparing')
                }
              >
                Accept Order
              </button>
            )}

            {order.status === 'Preparing' && (
              <button
                onClick={() =>
                  updateStatus(order._id, 'Ready')
                }
              >
                Order Ready
              </button>
            )}

            {order.status === 'Ready' && (
              <h3>Order is Ready!</h3>
            )}

            {/* Single Cancel Order Button */}
            {order.status !== 'Cancelled' && (
              <button
                onClick={() => cancelOrder(order._id)}
                style={{
                  backgroundColor: '#dc3545',
                  color: 'white',
                  padding: '10px 18px',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  marginTop: '10px'
                }}
              >
                Cancel Order
              </button>
            )}

            {order.status === 'Cancelled' && (
              <h3 style={{ color: 'red' }}>
                Order Cancelled
              </h3>
            )}

          </div>
        ))
      )}

      <hr />

      {/* Customer Bill Requests */}
      <h1>Customer Bill Requests</h1>

      {billRequests.length === 0 ? (
        <p>No Bill Requests yet.</p>
      ) : (
        billRequests.map((request) => (
          <div
            key={request._id}
            style={{
              border: '2px solid #4caf50',
              padding: '15px',
              marginBottom: '15px',
              borderRadius: '10px'
            }}
          >
            <h2>Table Number: {request.tableNumber}</h2>

            <p>Order ID: {request.orderId}</p>

            <h3>Total Amount: ₹{request.totalAmount}</h3>

            <h3>Bill Status: {request.status}</h3>

            {request.status === 'Pending' && (
              <button
                onClick={() =>
                  updateBillStatus(
                    request.orderId,
                    'Bill Generated'
                  )
                }
              >
                Bill Generated
              </button>
            )}

            {request.status === 'Bill Generated' && (
              <button
                onClick={() =>
                  updateBillStatus(
                    request.orderId,
                    'Paid'
                  )
                }
              >
                Mark as Paid
              </button>
            )}

            {request.status === 'Paid' && (
              <h3>Payment Completed!</h3>
            )}

          </div>
        ))
      )}

    </div>
  );
}

export default Kitchen;
