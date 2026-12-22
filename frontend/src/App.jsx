import Kitchen from './Kitchen';
import { useState } from 'react';
import './App.css';
import menuData from './menuData';

function App() {
  const [cart, setCart] = useState([]);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderMessage, setOrderMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const tableNumber =
    new URLSearchParams(window.location.search).get('table') || 'Not Assigned';

  // Kitchen Page
  if (window.location.pathname === '/kitchen') {
    return <Kitchen />;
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

  async function confirmOrder() {
    if (cart.length === 0 || loading) return;

    setLoading(true);
    setOrderMessage('');

    try {
      const response = await fetch('http://localhost:5000/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tableNumber,
          items: cart,
          totalAmount
        })
      });

      if (!response.ok) {
        throw new Error('Order could not be placed');
      }

      const data = await response.json();

      setOrderPlaced(true);
      setOrderMessage(
        `Order Successfully Placed! Order ID: ${data.order.id}`
      );
      setCart([]);
    } catch (error) {
      setOrderPlaced(false);
      setOrderMessage(
        'Order failed! Please check that Backend is running.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="website">
      <h1>Restaurant Menu</h1>
      <p>Choose your favourite food</p>

      <p className="table-number">
        Table Number: {tableNumber}
      </p>

      <div className="qr-section">
        <h2>Table QR Codes</h2>

        <div className="qr-list">
          {[1, 2, 3].map((number) => (
            <div className="qr-card" key={number}>
              <h3>Table {number}</h3>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                  `https://aquamarine-cocada-5853bd.netlify.app/?table=${number}`
                )}`}
                alt={`Table ${number} QR Code`}
              />
            </div>
          ))}
        </div>
      </div>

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
      </div>
    </div>
  );
}

export default App;
