import AdminLogin from './AdminLogin';
import Kitchen from './Kitchen';
import Admin from './Admin';
import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import menuData from './menuData';
import { QRCodeSVG } from 'qrcode.react';
import {
  apiUrl,
  getPublicBaseUrl,
  parseJsonSafely
} from './config';

function App() {
  const [cart, setCart] = useState([]);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [placedOrderTotal, setPlacedOrderTotal] = useState(0);
  const [orderStatus, setOrderStatus] = useState('');
  const [orderMessage, setOrderMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Bill Request States
  const [billRequested, setBillRequested] = useState(false);
  const [billMessage, setBillMessage] = useState('');
  const [billLoading, setBillLoading] = useState(false);

  const rawTable = new URLSearchParams(window.location.search).get('table');
  const tableNumber = rawTable && rawTable.trim() ? rawTable.trim() : 'Not Assigned';
  const publicBaseUrl = getPublicBaseUrl();
  const qrBaseUrl = publicBaseUrl || window.location.origin;
  const statusCheckInFlight = useRef(false);

  // Check Customer Order Status
  const checkOrderStatus = useCallback(async () => {
    if (!orderId || statusCheckInFlight.current) return;

    statusCheckInFlight.current = true;
    try {
      const response = await fetch(
        apiUrl(`/api/orders/${encodeURIComponent(orderId)}`),
        { cache: 'no-store' }
      );

      if (!response.ok) {
        throw new Error('Could not fetch order status');
      }

      const myOrder = await parseJsonSafely(response);

      if (myOrder && myOrder.status) {
        setOrderStatus(myOrder.status);
      }
    } catch (error) {
      console.log('Error checking order status:', error);
    } finally {
      statusCheckInFlight.current = false;
    }
  }, [orderId]);

  // Automatically Check Status Every 3 Seconds and on Tab Focus / Reconnect
  useEffect(() => {
    if (!orderId) return;

    checkOrderStatus();

    const interval = setInterval(checkOrderStatus, 3000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkOrderStatus();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', checkOrderStatus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', checkOrderStatus);
    };
  }, [orderId, checkOrderStatus]);

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';

  // Kitchen Page
  if (pathname === '/kitchen') {
    return <Kitchen />;
  }
  // Admin Login Page
  if (pathname === '/admin') {
  if (!isAdminLoggedIn) {
    return (
      <AdminLogin
        onLogin={() => setIsAdminLoggedIn(true)}
      />
    );
  }

return (
  <Admin
    onLogout={() => setIsAdminLoggedIn(false)}
  />
);
}
  function addToCart(item) {
    setOrderPlaced(false);
    setOrderMessage('');

    const existingItem = cart.find(
      (cartItem) => cartItem.name === item.name
    );

    if (existingItem) {
      setCart(
        cart.map((cartItem) =>
          cartItem.name === item.name
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        )
      );
    } else {
      setCart([...cart, { ...item, quantity: 1 }]);
    }
  }

  function increaseQuantity(name) {
    setCart(
      cart.map((item) =>
        item.name === name
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  }

  function decreaseQuantity(name) {
    setCart(
      cart
        .map((item) =>
          item.name === name
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  const totalAmount = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );


// Confirm Order
async function confirmOrder() {
  if (cart.length === 0 || loading) return;

  setLoading(true);
  setOrderMessage('');
  setBillRequested(false);
  setBillMessage('');

  try {
    const response = await fetch(
      apiUrl('/api/orders'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tableNumber,
          items: cart,
          totalAmount
        })
      }
    );

    const data = await parseJsonSafely(response);

    if (!response.ok || !data || !data._id) {
      throw new Error(data?.message || 'Order could not be placed');
    }

    setOrderPlaced(true);
    setOrderId(data._id);
    setPlacedOrderTotal(data.totalAmount);
    setOrderStatus(data.status || 'New Order');

    setOrderMessage(
      `Order Successfully Placed! Order ID: ${data._id}`
    );

    setCart([]);

  } catch (error) {
    console.error('Order Error:', error);

    setOrderPlaced(false);
    setOrderMessage(
      `Order failed! ${error.message || 'Please check your internet connection and try again.'}`
    );

  } finally {
    setLoading(false);
  }
}

  // Customer Request Bill
  async function requestBill() {
    if (!orderId || billLoading || billRequested) return;

    setBillLoading(true);
    setBillMessage('');

    try {
      const response = await fetch(
        apiUrl('/api/bill-requests'),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            tableNumber,
            orderId,
            totalAmount: placedOrderTotal
          })
        }
      );

      const data = await parseJsonSafely(response);

      if (!response.ok) {
        throw new Error(data?.message || 'Bill request failed');
      }

      setBillRequested(true);
      setBillMessage('Bill Request Sent Successfully!');

    } catch (error) {
      setBillMessage(error.message || 'Could not request bill. Please try again.');
    } finally {
      setBillLoading(false);
    }
  }

  return (
    <div className="website">
      <h1>Restaurant Menu</h1>
      <p>Choose your favourite food</p>

      <p className="table-number">
        Table Number: {tableNumber}
      </p>

      {/* QR Codes */}
      <div className="qr-section">
        <h2>Table QR Codes</h2>

        <div className="qr-list">
          {[1, 2, 3].map((number) => {
            const qrUrl = `${qrBaseUrl}/?table=${number}`;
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

        {!publicBaseUrl && (
          <p className="qr-warning">
            Preview mode: these QR codes currently point to{' '}
            <code>{qrBaseUrl}</code> (local only). Open this site from your
            deployed HTTPS URL or set <code>VITE_PUBLIC_URL</code> so scanning
            works on mobile data.
          </p>
        )}
      </div>

      {/* Menu */}
      {menuData.map((category) => (
        <div className="category" key={category.category}>
          <h2>{category.category}</h2>

          <div className="menu-list">
            {category.items.map((item) => (
              <div className="menu-card" key={item.name}>
                <h3>{item.name}</h3>

                {item.description && <p>{item.description}</p>}

                <h4>₹{item.price}</h4>

                <button onClick={() => addToCart(item)}>
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Cart */}
      <div className="cart-section">
        <h2>My Cart</h2>

        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          <>
            {cart.map((item) => (
              <div className="cart-item" key={item.name}>
                <span>{item.name} - ₹{item.price}</span>

                <div className="quantity">
                  <button onClick={() => decreaseQuantity(item.name)}>
                    -
                  </button>

                  <span>{item.quantity}</span>

                  <button onClick={() => increaseQuantity(item.name)}>
                    +
                  </button>
                </div>

                <strong>₹{item.price * item.quantity}</strong>
              </div>
            ))}

            <h3 className="total">Total: ₹{totalAmount}</h3>

            <button
              className="confirm-button"
              onClick={confirmOrder}
              disabled={loading}
            >
              {loading ? 'Placing Order...' : 'Confirm Order'}
            </button>
          </>
        )}

        {orderMessage && (
          <h3 className={orderPlaced ? 'success-message' : ''}>
            {orderMessage}
          </h3>
        )}

        {/* Customer Order Status */}
        {orderId && (
          <div className="order-status">
            <h2>My Order Status</h2>

            <p>Order ID: {orderId}</p>

            <h3>Status: {orderStatus || 'Checking...'}</h3>

            {orderStatus === 'Ready' && (
              <h2>Your Order is Ready! Please collect it.</h2>
            )}

            {/* Request Bill Button */}
            <div className="bill-section">
              <h2>Need Your Bill?</h2>

              <button
                className="confirm-button"
                onClick={requestBill}
                disabled={billLoading || billRequested}
              >
                {billLoading
                  ? 'Sending Request...'
                  : billRequested
                  ? 'Bill Requested'
                  : 'Request Bill'}
              </button>

              {billMessage && (
                <h3>{billMessage}</h3>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
