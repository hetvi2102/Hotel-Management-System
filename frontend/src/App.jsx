import AdminLogin from './AdminLogin';
import Kitchen from './Kitchen';
import Admin from './Admin';
import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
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
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelMessage, setCancelMessage] = useState('');
  const [orderMessage, setOrderMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [inventoryLoaded, setInventoryLoaded] = useState(false);
  const [customerMenuData, setCustomerMenuData] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [billRequested, setBillRequested] = useState(false);
  const [billMessage, setBillMessage] = useState('');
  const [billLoading, setBillLoading] = useState(false);
  const [billStatus, setBillStatus] = useState('');
  const [billOrder, setBillOrder] = useState(null);

  const rawTable = new URLSearchParams(window.location.search).get('table');

  const tableNumber =
    rawTable && rawTable.trim() ? rawTable.trim() : 'Not Assigned';

  const publicBaseUrl = getPublicBaseUrl();
  const qrBaseUrl = publicBaseUrl || window.location.origin;

  const pathname =
    window.location.pathname.replace(/\/+$/, '') || '/';

  const statusCheckInFlight = useRef(false);

  // Fetch Inventory Stock
  useEffect(() => {
    let active = true;

    async function fetchStock() {
      try {
        const response = await fetch(
          apiUrl('/api/inventory'),
          { cache: 'no-store' }
        );

        const data = await parseJsonSafely(response);

        if (response.ok && Array.isArray(data) && active) {
          setInventory(data);
          setInventoryLoaded(true);
        }
      } catch (error) {
        console.log('Inventory Fetch Error:', error);
      }
    }

    fetchStock();

    const interval = setInterval(fetchStock, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  // Fetch Customer Menu
useEffect(() => {
  let active = true;

  async function fetchMenu() {
    try {
      const response = await fetch(
        apiUrl('/api/menu'),
        { cache: 'no-store' }
      );

      const data = await parseJsonSafely(response);

      if (response.ok && Array.isArray(data) && active) {
        const groupedMenu = [];

        data.forEach((item) => {
          let categoryGroup = groupedMenu.find(
            (group) =>
              group.mainCategory === item.mainCategory &&
              group.category === item.category
          );

          if (!categoryGroup) {
            categoryGroup = {
              mainCategory: item.mainCategory,
              category: item.category,
              items: []
            };

            groupedMenu.push(categoryGroup);
          }

          categoryGroup.items.push(item);
        });

        setCustomerMenuData(groupedMenu);
      }
    } catch (error) {
      console.log('Customer Menu Fetch Error:', error);
    }
  }

  fetchMenu();

  const interval = setInterval(fetchMenu, 5000);

  return () => {
    active = false;
    clearInterval(interval);
  };
}, []);

  // Get Available Stock
  function getAvailableStock(itemName) {
    const stockItem = inventory.find(
      (stock) =>
        stock.name.toLowerCase() === itemName.toLowerCase()
    );

    return stockItem ? Number(stockItem.stock) : 0;
  }

  // Check Order Status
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
  async function cancelMyOrder() {
  if (!orderId || cancelLoading) return;

  const confirmed = window.confirm(
    'Are you sure you want to cancel this order?'
  );

  if (!confirmed) return;

  setCancelLoading(true);
  setCancelMessage('');

  try {
    const response = await fetch(
      apiUrl(`/api/orders/${encodeURIComponent(orderId)}/cancel`),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          source: 'customer'
        })
      }
    );

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      throw new Error(
        data?.message || 'Order cancellation failed'
      );
    }

    setOrderStatus('Cancelled');
    setBillStatus('Cancelled');
    setCancelMessage('Your order has been cancelled successfully.');

    await checkOrderStatus();

  } catch (error) {
    setCancelMessage(
      error.message || 'Could not cancel order'
    );
    await checkOrderStatus();

  } finally {
    setCancelLoading(false);
  }
}

  // Check Bill Status
  useEffect(() => {
    if (!orderId || !billRequested) return;

    let active = true;

    const checkBillStatus = async () => {
      try {
        const response = await fetch(
          apiUrl('/api/bill-requests'),
          { cache: 'no-store' }
        );

        if (!response.ok) return;

        const requests = await parseJsonSafely(response);

        if (!Array.isArray(requests)) return;

        const myBill = requests.find(
          (bill) => String(bill.orderId) === String(orderId)
        );

        if (!myBill || !active) return;

        setBillStatus(myBill.status);

        if (
          myBill.status === 'Bill Generated' ||
          myBill.status === 'Paid'
        ) {
          const orderResponse = await fetch(
            apiUrl(`/api/orders/${encodeURIComponent(orderId)}`),
            { cache: 'no-store' }
          );

          if (!orderResponse.ok) return;

          const orderData = await parseJsonSafely(orderResponse);

          if (active) {
            setBillOrder(orderData);
          }
        }
      } catch (error) {
        console.log('Error checking bill:', error);
      }
    };

    checkBillStatus();

    const interval = setInterval(checkBillStatus, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [orderId, billRequested]);

  // Kitchen Page
  if (pathname === '/kitchen') {
    return <Kitchen />;
  }

  // Admin Page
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

  // Add Item to Cart
  function addToCart(item) {
    if (!inventoryLoaded) {
      setOrderMessage('Please wait. Stock is loading.');
      return;
    }

    const availableStock = getAvailableStock(item.name);

    const existingItem = cart.find(
      (cartItem) => cartItem.name === item.name
    );

    const currentQuantity = existingItem
      ? existingItem.quantity
      : 0;

    if (availableStock <= 0) {
      setOrderMessage(`${item.name} is out of stock.`);
      return;
    }

    if (currentQuantity >= availableStock) {
      setOrderMessage(
        `Only ${availableStock} ${item.name} available in stock.`
      );
      return;
    }

    setOrderPlaced(false);
    setOrderMessage('');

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

  // Increase Quantity
  function increaseQuantity(name) {
    const availableStock = getAvailableStock(name);

    const existingItem = cart.find(
      (item) => item.name === name
    );

    if (!existingItem) return;

    if (existingItem.quantity >= availableStock) {
      setOrderMessage(
        `Only ${availableStock} ${name} available in stock.`
      );
      return;
    }

    setOrderMessage('');

    setCart(
      cart.map((item) =>
        item.name === name
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  }

  // Decrease Quantity
  function decreaseQuantity(name) {
    setOrderMessage('');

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
  const filteredMenuData = customerMenuData.map((category) => ({
  ...category,
  items: category.items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  )
})).filter((category) => category.items.length > 0);

  // Confirm Order
  async function confirmOrder() {
    if (cart.length === 0 || loading) return;

    setLoading(true);
    setOrderMessage('');
    setBillRequested(false);
    setBillMessage('');
    setBillStatus('');
    setBillOrder(null);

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
        throw new Error(
          data?.message || 'Order could not be placed'
        );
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

  // Request Bill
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
        throw new Error(
          data?.message || 'Bill request failed'
        );
      }

      setBillRequested(true);
      setBillMessage('Bill Request Sent Successfully!');

    } catch (error) {
      setBillMessage(
        error.message || 'Could not request bill. Please try again.'
      );
    } finally {
      setBillLoading(false);
    }
  }

  // Demo Bill GST Calculation
  const billSubtotal = billOrder
    ? (billOrder.items || []).reduce(
        (total, item) =>
          total +
          Number(item.price || 0) * Number(item.quantity || 0),
        0
      )
    : placedOrderTotal;

  const cgstAmount = billSubtotal * 0.025;
  const sgstAmount = billSubtotal * 0.025;
  const billGrandTotal = billSubtotal + cgstAmount + sgstAmount;

  return (
    
<div className="website">
  <header className="restaurant-header">
    <div className="header-brand">
      <span className="brand-icon">✦</span>
      <span>GRAND RESTAURANT</span>
    </div>

    <div className="header-content">
      <p className="header-subtitle">WELCOME TO OUR RESTAURANT</p>
      <h1>Discover Our Menu</h1>
      <p>Fresh Flavours. Delicious Moments.</p>
    </div>

    <div className="table-badge">
      <span>YOUR TABLE</span>
      <strong>{tableNumber}</strong>
    </div>
  </header>

      {/* Menu Search */}

{/* Menu Search */}
<div className="menu-search">
  <span className="search-icon">⌕</span>
  <input
    type="text"
    placeholder="Search your favourite food..."
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
  />
</div>

      {/* Menu */}
      {filteredMenuData.map((category, index) => {
        const showMainHeading =
          index === 0 ||
          filteredMenuData[index - 1].mainCategory !== category.mainCategory;

        return (
          <div key={category.category}>
            {showMainHeading &&
              category.mainCategory !== category.category && (
                <h1 className="main-category-heading">
                  {category.mainCategory}
                </h1>
              )}

            <div className="category">
              <h2>{category.category}</h2>

              <div className="menu-list">
                {category.items.map((item) => {
                  const availableStock = getAvailableStock(item.name);

                  const cartItem = cart.find(
                    (cartItem) => cartItem.name === item.name
                  );

                  const currentQuantity = cartItem
                    ? cartItem.quantity
                    : 0;

                  const outOfStock =
                    inventoryLoaded && availableStock <= 0;

                  const maxStockAdded =
                    inventoryLoaded &&
                    availableStock > 0 &&
                    currentQuantity >= availableStock;

                  return (
                    <div className="menu-card" key={item.name}>
                      <h3>{item.name}</h3>

                      {item.description && (
                        <p>{item.description}</p>
                      )}

                      <h4>₹{item.price}</h4>

                      <p className="stock-status">
                        {!inventoryLoaded
                          ? 'Checking Stock...'
                          : availableStock > 0
                          ? `Available Stock: ${availableStock}`
                          : 'Out of Stock'}
                      </p>
                      {item.imageUrl && (
  <img
    src={item.imageUrl}
    alt={item.name}
    style={{
      width: '100%',
      maxWidth: '250px',
      height: '180px',
      objectFit: 'cover',
      borderRadius: '10px',
      marginBottom: '10px'
    }}
  />
)}
                       
                      <button
                        onClick={() => addToCart(item)}
                        disabled={
                          !inventoryLoaded ||
                          outOfStock ||
                          maxStockAdded
                        }
                      >
                        {!inventoryLoaded
                          ? 'Loading...'
                          : outOfStock
                          ? 'Out of Stock'
                          : maxStockAdded
                          ? 'Maximum Stock Added'
                          : 'Add to Cart'}
                      </button>
                                            {currentQuantity > 0 && (
                        <div style={{
                          marginTop: '12px',
                          padding: '10px',
                          background: '#f5f1eb',
                          borderRadius: '8px'
                        }}>
                          <p style={{ marginBottom: '8px' }}>
                            Selected Quantity: {currentQuantity}
                          </p>

                          <div style={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            gap: '15px'
                          }}>
                            <button
                              onClick={() => decreaseQuantity(item.name)}
                            >
                              -
                            </button>

                            <strong>{currentQuantity}</strong>

                            <button
                              onClick={() => increaseQuantity(item.name)}
                              disabled={currentQuantity >= availableStock}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}

{/* Floating Cart Bar */}
{cart.length > 0 && !orderPlaced && (
  <div className="floating-cart-bar">
    <div className="floating-cart-info">
      <span className="floating-cart-count">
        {cart.reduce((total, item) => total + item.quantity, 0)} Items
      </span>
      <strong>₹{totalAmount}</strong>
    </div>

    <button
      className="floating-cart-button"
      onClick={() => {
        document.querySelector('.cart-section')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }}
    >
      View Cart →
    </button>
  </div>
)}


      {/* Cart */}
      <div className="cart-section">
        <h2>My Cart</h2>

        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          <>
            {cart.map((item) => {
              const availableStock = getAvailableStock(item.name);

              return (
                <div className="cart-item" key={item.name}>
                  <span>
                    {item.name} - ₹{item.price}
                  </span>

                  <div className="quantity">
                    <button
                      onClick={() => decreaseQuantity(item.name)}
                    >
                      -
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      onClick={() => increaseQuantity(item.name)}
                      disabled={
                        !inventoryLoaded ||
                        item.quantity >= availableStock
                      }
                    >
                      +
                    </button>
                  </div>

                  <strong>
                    ₹{item.price * item.quantity}
                  </strong>
                </div>
              );
            })}

            <h3 className="total">
              Total: ₹{totalAmount}
            </h3>

            <button
              className="confirm-button"
              onClick={confirmOrder}
              disabled={loading || !inventoryLoaded}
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

        {/* Order Status */}
        {orderId && (
          <div className="order-status">
            <h2>My Order Status</h2>

            <p>Order ID: {orderId}</p>

            <h3>
              Status: {orderStatus || 'Checking...'}
            </h3>
            {orderStatus === 'New Order' && (
  <button
    className="confirm-button"
    onClick={cancelMyOrder}
    disabled={cancelLoading}
  >
    {cancelLoading ? 'Cancelling Order...' : 'Cancel Order'}
  </button>
)}

{cancelMessage && (
  <h3>{cancelMessage}</h3>
)}

{orderStatus === 'Cancelled' && (
  <h3>Your order has been cancelled.</h3>
)}

            {orderStatus === 'Ready' && (
              <h2>
                Your Order is Ready! Please collect it.
              </h2>
            )}

            {/* Bill Section */}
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

              {/* Professional Demo Bill */}
              {billOrder && (
                <div className="bill-details" id="customer-bill">
                  <div className="bill-header">
                    <h1>RESTAURANT MANAGEMENT SYSTEM</h1>
                    <p>Thank you for dining with us!</p>
                    <h2>DEMO INVOICE</h2>
                    <p>DEMO BILL - NOT A TAX INVOICE</p>
                  </div>

                  <hr />

                  <div className="bill-info">
                    <p>
                      <strong>Bill Number:</strong> {billOrder._id}
                    </p>

                    <p>
                      <strong>Order ID:</strong> {orderId}
                    </p>

                    <p>
                      <strong>Table Number:</strong> {billOrder.tableNumber}
                    </p>

                    <p>
                      <strong>Date & Time:</strong>{' '}
                      {billOrder.createdAt
                        ? new Date(billOrder.createdAt).toLocaleString('en-IN')
                        : new Date().toLocaleString('en-IN')}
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
                        {(billOrder.items || []).map((item, index) => (
                          <tr key={index}>
                            <td>{item.name}</td>
                            <td>{item.quantity}</td>
                            <td>₹{Number(item.price).toFixed(2)}</td>
                            <td>
                              ₹{(
                                Number(item.price) * Number(item.quantity)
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
                      <strong>Subtotal:</strong>
                      ₹{billSubtotal.toFixed(2)}
                    </p>

                    <p>
                      <strong>Discount:</strong>
                      ₹0.00
                    </p>

                    <p>
                      <strong>Taxable Amount:</strong>
                      ₹{billSubtotal.toFixed(2)}
                    </p>

                    <p>
                      <strong>CGST (2.5%):</strong>
                      ₹{cgstAmount.toFixed(2)}
                    </p>

                    <p>
                      <strong>SGST (2.5%):</strong>
                      ₹{sgstAmount.toFixed(2)}
                    </p>

                    <hr />

                    <h2>
                      Grand Total: ₹{billGrandTotal.toFixed(2)}
                    </h2>
                  </div>

                  <hr />

                  <div className="bill-payment">
                    <h3>Payment Status: {billStatus}</h3>

                    <p>
                      <strong>Paid Amount:</strong>{' '}
                      ₹{billStatus === 'Paid'
                        ? billGrandTotal.toFixed(2)
                        : '0.00'}
                    </p>

                    <p>
                      <strong>Balance:</strong>{' '}
                      ₹{billStatus === 'Paid'
                        ? '0.00'
                        : billGrandTotal.toFixed(2)}
                    </p>
                  </div>

                  <p className="bill-thankyou">
                    Thank You! Visit Again.
                  </p>

                  <button
  className="confirm-button no-print"
  onClick={() => {
    const bill = document.getElementById('customer-bill');

    if (!bill) {
      alert('Bill not found');
      return;
    }

    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      alert('Please allow pop-ups to print the bill.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Restaurant Bill</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm;
            }

            * {
              box-sizing: border-box;
            }

            body {
              font-family: Arial, sans-serif;
              color: #222;
              margin: 0;
              padding: 0;
              font-size: 12px;
            }

            .bill-details {
              width: 100%;
              max-width: 700px;
              margin: auto;
              padding: 15px;
              background: white;
            }

            .bill-header {
              text-align: center;
              margin-bottom: 15px;
            }

            .bill-header h1 {
              font-size: 22px;
            }

            .bill-info {
              line-height: 1.6;
              margin: 12px 0;
            }

            .bill-table {
              width: 100%;
              border-collapse: collapse;
              margin: 12px 0;
            }

            .bill-table th,
            .bill-table td {
              border: 1px solid #ddd;
              padding: 8px;
              text-align: center;
            }

            .bill-table th {
              background: #1d3557;
              color: white;
            }

            .bill-total {
              text-align: right;
              line-height: 1.6;
            }

            .bill-payment {
              margin-top: 12px;
              padding: 10px;
              background: #f7f7f7;
            }

            .bill-thankyou {
              text-align: center;
              margin-top: 20px;
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          ${bill.outerHTML}
        </body>
      </html>
    `);

    printWindow.document.close();

setTimeout(() => {
  printWindow.focus();
  printWindow.print();
}, 500);
  }}
>
  Print / Download Bill
</button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
