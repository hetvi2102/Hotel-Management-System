
import { useEffect, useState } from 'react';

function Kitchen() {
  const [orders, setOrders] = useState([]);

  async function fetchOrders() {
    try {
      const response = await fetch('http://localhost:5000/orders');
      const data = await response.json();
      setOrders(data);
    } catch (error) {
      console.log('Error loading orders:', error);
    }
  }

  async function updateStatus(orderId, newStatus) {
    try {
      const response = await fetch(
        `http://localhost:5000/orders/${orderId}`,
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

      if (!response.ok) {
        throw new Error('Status update failed');
      }

      await fetchOrders();
    } catch (error) {
      alert('Could not update order status');
    }
  }

  useEffect(() => {
    fetchOrders();

    const interval = setInterval(fetchOrders, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '25px' }}>
      <h1>Kitchen Display System</h1>
      <h3>New Customer Orders</h3>

      {orders.length === 0 ? (
        <p>No orders received yet.</p>
      ) : (
        orders.map((order) => (
          <div
            key={order.id}
            style={{
              border: '2px solid #ccc',
              padding: '15px',
              marginBottom: '15px',
              borderRadius: '10px'
            }}
          >
            <h2>Table Number: {order.tableNumber}</h2>

            <p>Order ID: {order.id}</p>

            {order.items.map((item, index) => (
              <p key={index}>
                {item.name} × {item.quantity}
              </p>
            ))}

            <h3>Total: ₹{order.totalAmount}</h3>

            <h3>Status: {order.status}</h3>

            {order.status === 'New Order' && (
              <button
                onClick={() => updateStatus(order.id, 'Preparing')}
              >
                Accept Order
              </button>
            )}

            {order.status === 'Preparing' && (
              <button
                onClick={() => updateStatus(order.id, 'Ready')}
              >
                Order Ready
              </button>
            )}

            {order.status === 'Ready' && (
              <h3>Order is Ready!</h3>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default Kitchen;
