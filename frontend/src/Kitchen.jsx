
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
    <div className="kitchen-dashboard">

      {/* Kitchen Header */}
      <div className="kitchen-header">
        <div>
          <h1>Kitchen Dashboard</h1>
          <p>Manage customer orders and kitchen activities</p>
        </div>

        <div className="kitchen-live-status">
          <span className="live-dot"></span>
          Live Kitchen
        </div>
      </div>

      {/* Sync Status */}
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
      <h2 className="kitchen-section-title">
        New Customer Orders
      </h2>

      {orders.length === 0 ? (
        <p className="kitchen-empty-message">
          No orders received yet.
        </p>
      ) : (
        orders.map((order) => (
          <div
            key={order._id}
            className={`kitchen-order-card ${(order.status || '')
              .toLowerCase()
              .replace(/\s+/g, '-')}`}
          >

            {/* Table and Token Information */}
            <div className="kitchen-order-top">
              <div>
                <p className="kitchen-label">TABLE NUMBER</p>
                <h2>Table {order.tableNumber}</h2>
              </div>

              <div className="kitchen-token-box">
                <p>TOKEN NUMBER</p>
                <h2>
                  {String(order.tokenNumber ?? 'N/A').padStart(3, '0')}
                </h2>
              </div>
            </div>

            <p className="kitchen-order-id">
              Order ID: {order._id}
            </p>

            {/* Order Status */}
            <div
              className={`kitchen-status-badge ${(order.status || '')
                .toLowerCase()
                .replace(/\s+/g, '-')}`}
            >
              {order.status}
            </div>

            {/* Order Items */}
            <div className="kitchen-items-section">
              <h3>Order Items</h3>

              {(order.items || []).map((item, index) => (
                <div className="kitchen-item-row" key={index}>
                  <span>{item.name}</span>

                  <span className="kitchen-item-quantity">
                    × {item.quantity}
                  </span>
                </div>
              ))}
            </div>

            {/* Total Amount */}
            <div className="kitchen-order-total">
              <span>Total Amount</span>
              <strong>₹{order.totalAmount}</strong>
            </div>

            {/* Accept Order */}
            {order.status === 'New Order' && (
              <button
                className="kitchen-action-btn accept-btn"
                onClick={() =>
                  updateStatus(order._id, 'Preparing')
                }
              >
                Accept Order
              </button>
            )}

            {/* Mark Order Ready */}
            {order.status === 'Preparing' && (
              <button
                className="kitchen-action-btn ready-btn"
                onClick={() =>
                  updateStatus(order._id, 'Ready')
                }
              >
                Order Ready
              </button>
            )}

            {/* Ready Message */}
            {order.status === 'Ready' && (
              <h3 className="kitchen-ready-message">
                Order is Ready!
              </h3>
            )}

            {/* Cancel Order */}
            {order.status !== 'Cancelled' && (
              <button
                className="kitchen-action-btn cancel-btn"
                onClick={() => cancelOrder(order._id)}
              >
                Cancel Order
              </button>
            )}

            {/* Cancelled Message */}
            {order.status === 'Cancelled' && (
              <h3 className="kitchen-cancelled-message">
                Order Cancelled
              </h3>
            )}

          </div>
        ))
      )}

      <hr className="kitchen-divider" />

      {/* Customer Bill Requests */}
      <h2 className="kitchen-section-title">
        Customer Bill Requests
      </h2>

      {billRequests.length === 0 ? (
        <p className="kitchen-empty-message">
          No Bill Requests yet.
        </p>
      ) : (
        billRequests.map((request) => (
          <div
            key={request._id}
            className="kitchen-bill-card"
          >

            <div className="kitchen-bill-header">
              <h2>Table {request.tableNumber}</h2>

              <span
                className={`kitchen-bill-status ${(request.status || '')
                  .toLowerCase()
                  .replace(/\s+/g, '-')}`}
              >
                {request.status}
              </span>
            </div>

            <p className="kitchen-order-id">
              Order ID: {request.orderId}
            </p>

            <div className="kitchen-order-total">
              <span>Total Amount</span>
              <strong>₹{request.totalAmount}</strong>
            </div>

            {/* Generate Bill */}
            {request.status === 'Pending' && (
              <button
                className="kitchen-action-btn accept-btn"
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

            {/* Mark Payment as Paid */}
            {request.status === 'Bill Generated' && (
              <button
                className="kitchen-action-btn ready-btn"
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

            {/* Payment Completed */}
            {request.status === 'Paid' && (
              <h3 className="kitchen-ready-message">
                Payment Completed!
              </h3>
            )}

          </div>
        ))
      )}

    </div>
  );
}

export default Kitchen;
