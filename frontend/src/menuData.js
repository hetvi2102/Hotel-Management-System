
const menuData = [
  {
    mainCategory: "Gujarati Food",
    category: "Gujarati Food",
    items: [
      {
        name: "Gujarati Unlimited Thali",
        price: 180,
        description: "Rotli, Sabji, Dal, Rice, Kadhi, Chaas and Sweet"
      }
    ]
  },

  {
    mainCategory: "Punjabi Food",
    category: "Punjabi Sabji",
    items: [
      { name: "Paneer Butter Masala", price: 380 },
      { name: "Kaju Curry", price: 380 },
      { name: "Veg Kolhapuri", price: 380 },
      { name: "Sev Tomato", price: 370 },
      { name: "Mix Veg", price: 380 },
      { name: "Palak Paneer", price: 390 }
    ]
  },

  {
    mainCategory: "Punjabi Food",
    category: "Roti & Naan",
    items: [
      { name: "Tandoori Roti", price: 60 },
      { name: "Butter Roti", price: 50 },
      { name: "Plain Naan", price: 40 },
      { name: "Butter Naan", price: 60 },
      { name: "Garlic Naan", price: 60 },
      { name: "Lachha Paratha", price: 50 }
    ]
  },

  {
    mainCategory: "Punjabi Food",
    category: "Biryani",
    items: [
      { name: "Veg Biryani", price: 270 },
      { name: "Paneer Biryani", price: 290 },
      { name: "Hyderabadi Veg Biryani", price: 290 },
      { name: "Dum Veg Biryani", price: 290 },
      { name: "Kaju Biryani", price: 280 },
      { name: "Handi Veg Biryani", price: 290 }
    ]
  },

  {
    mainCategory: "Chinese Food",
    category: "Manchurian",
    items: [
      { name: "Veg Manchurian Dry", price: 170 },
      { name: "Veg Manchurian Gravy", price: 180 },
      { name: "Paneer Manchurian", price: 190 },
      { name: "Gobi Manchurian", price: 170 },
      { name: "Mushroom Manchurian", price: 170 }
    ]
  },

  {
    mainCategory: "Chinese Food",
    category: "Noodles",
    items: [
      { name: "Veg Hakka Noodles", price: 170 },
      { name: "Schezwan Noodles", price: 180 },
      { name: "Paneer Noodles", price: 190 },
      { name: "Mushroom Noodles", price: 180 },
      { name: "Garlic Noodles", price: 180 },
      { name: "Triple Schezwan Noodles", price: 210 }
    ]
  },

  {
    mainCategory: "Chinese Food",
    category: "Soup",
    items: [
      { name: "Tomato Soup", price: 270 },
      { name: "Manchow Soup", price: 280 },
      { name: "Hot and Sour Soup", price: 260 },
      { name: "Sweet Corn Soup", price: 280 },
      { name: "Clear Vegetable Soup", price: 280 }
    ]
  },

  {
    mainCategory: "Fast Food",
    category: "Pizza",
    items: [
      { name: "Margherita Pizza", price: 180 },
      { name: "Cheese Pizza", price: 210 },
      { name: "Farmhouse Pizza", price: 190 },
      { name: "Paneer Tikka Pizza", price: 190 },
      { name: "Mexican Pizza", price: 210 },
      { name: "Veg Supreme Pizza", price: 210 }
    ]
  },

  {
    mainCategory: "Fast Food",
    category: "Sandwich",
    items: [
      { name: "Veg Sandwich", price: 130 },
      { name: "Cheese Sandwich", price: 170 },
      { name: "Grill Sandwich", price: 180 },
      { name: "Club Sandwich", price: 160 },
      { name: "Bombay Masala Sandwich", price: 140 },
      { name: "Paneer Tikka Sandwich", price: 160 },
      { name: "Corn Cheese Sandwich", price: 180 }
    ]
  },

  {
    mainCategory: "Fast Food",
    category: "French Fries",
    items: [
      { name: "Salted French Fries", price: 90 },
      { name: "Peri Peri French Fries", price: 110 },
      { name: "Masala French Fries", price: 90 },
      { name: "Cheese French Fries", price: 130 },
      { name: "Loaded Cheese Fries", price: 130 }
    ]
  },

  {
    mainCategory: "Fast Food",
    category: "Burger",
    items: [
      { name: "Veg Burger", price: 60 },
      { name: "Cheese Burger", price: 70 },
      { name: "Aloo Tikki Burger", price: 70 },
      { name: "Paneer Burger", price: 80 },
      { name: "Mexican Burger", price: 80 },
      { name: "Double Cheese Burger", price: 90 }
    ]
  },

  {
    mainCategory: "Desserts",
    category: "Desserts",
    items: [
      { name: "Ice Cream - Chocolate", price: 60 },
      { name: "Ice Cream - Vanilla", price: 50 },
      { name: "Brownie with Ice Cream", price: 90 }
    ]
  }
];

// Set default stock for every food item
menuData.forEach((category) => {
  category.items.forEach((item) => {
    item.stock = 20;
    item.lowStockLimit = 5;
  });
});

export default menuData;
