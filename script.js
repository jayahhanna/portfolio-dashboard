// Store all investments in an array
const investments = [];
const STORAGE_KEY = "portfolioDashboardInvestments";

// Track which row is currently being edited (only one row at a time)
let editingIndex = null;
let originalRowData = null;

// Keep one chart instance so we can update it instead of recreating many charts
let allocationChart = null;

// Grab elements we need from the page
const form = document.getElementById("investment-form");
const message = document.getElementById("message");
const portfolioBody = document.getElementById("portfolio-body");

const totalInvestedEl = document.getElementById("total-invested");
const totalCurrentEl = document.getElementById("total-current");
const totalGainLossEl = document.getElementById("total-gain-loss");

const chartCanvas = document.getElementById("allocation-chart");
const chartEmptyState = document.getElementById("chart-empty-state");
const chartCanvasWrap = document.getElementById("chart-canvas-wrap");

// Input fields
const nameInput = document.getElementById("name");
const sharesInput = document.getElementById("shares");
const purchasePriceInput = document.getElementById("purchase-price");
const currentPriceInput = document.getElementById("current-price");

const chartColors = [
  "#3B82F6",
  "#0EA5E9",
  "#14B8A6",
  "#22C55E",
  "#EAB308",
  "#F97316",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4"
];

// Helper: format a number as currency
function formatCurrency(value) {
  return `$${value.toFixed(2)}`;
}

// Save current investments array to localStorage
function saveInvestmentsToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(investments));
}

// Load saved investments from localStorage when page starts
function loadInvestmentsFromStorage() {
  const savedData = localStorage.getItem(STORAGE_KEY);

  if (!savedData) return;

  try {
    const parsedData = JSON.parse(savedData);

    if (!Array.isArray(parsedData)) return;

    // Replace current array contents so existing references still work
    investments.length = 0;

    parsedData.forEach((item) => {
      investments.push({
        name: String(item.name || "").trim(),
        shares: Number(item.shares),
        purchasePrice: Number(item.purchasePrice),
        currentPrice: Number(item.currentPrice)
      });
    });
  } catch (error) {
    // If localStorage data is invalid, clear it to avoid repeated errors
    localStorage.removeItem(STORAGE_KEY);
  }
}

// Validate form/row input before adding or saving an investment
function validateInputs(name, shares, purchasePrice, currentPrice) {
  if (!name.trim()) {
    return "Please enter an investment name.";
  }

  if (isNaN(shares) || shares <= 0) {
    return "Number of shares must be greater than 0.";
  }

  if (isNaN(purchasePrice) || purchasePrice <= 0) {
    return "Purchase price must be greater than 0.";
  }

  if (isNaN(currentPrice) || currentPrice <= 0) {
    return "Current price must be greater than 0.";
  }

  return "";
}

// Build one table row for a single investment
function createRow(investment, index) {
  const totalCost = investment.shares * investment.purchasePrice;
  const currentValue = investment.shares * investment.currentPrice;
  const gainLoss = currentValue - totalCost;

  // Decide green (gain) or red (loss)
  const gainLossClass = gainLoss >= 0 ? "gain" : "loss";

  const row = document.createElement("tr");

  // If this row is in edit mode, show input fields + Save + Cancel
  if (editingIndex === index) {
    row.innerHTML = `
      <td><input type="text" class="row-input edit-name" value="${investment.name}" /></td>
      <td><input type="number" class="row-input edit-shares" min="0" step="any" value="${investment.shares}" /></td>
      <td><input type="number" class="row-input edit-purchase" min="0" step="any" value="${investment.purchasePrice}" /></td>
      <td><input type="number" class="row-input edit-current" min="0" step="any" value="${investment.currentPrice}" /></td>
      <td>${formatCurrency(totalCost)}</td>
      <td>${formatCurrency(currentValue)}</td>
      <td class="${gainLossClass}">${formatCurrency(gainLoss)}</td>
      <td>
        <div class="action-buttons">
          <button class="save-btn" data-index="${index}">Save</button>
          <button class="cancel-btn" data-index="${index}">Cancel</button>
        </div>
      </td>
    `;
    return row;
  }

  // Default row view: Edit + Delete buttons
  row.innerHTML = `
    <td>${investment.name}</td>
    <td>${investment.shares}</td>
    <td>${formatCurrency(investment.purchasePrice)}</td>
    <td>${formatCurrency(investment.currentPrice)}</td>
    <td>${formatCurrency(totalCost)}</td>
    <td>${formatCurrency(currentValue)}</td>
    <td class="${gainLossClass}">${formatCurrency(gainLoss)}</td>
    <td>
      <div class="action-buttons">
        <button class="edit-btn" data-index="${index}">Edit</button>
        <button class="delete-btn" data-index="${index}">Delete</button>
      </div>
    </td>
  `;

  return row;
}

// Render all rows in the table
function renderTable() {
  // Clear table body first
  portfolioBody.innerHTML = "";

  // Add each investment as a row
  investments.forEach((investment, index) => {
    const row = createRow(investment, index);
    portfolioBody.appendChild(row);
  });
}

// Build chart labels and values using current value (shares * current price)
function getAllocationData() {
  const labels = [];
  const values = [];

  investments.forEach((investment) => {
    const currentValue = investment.shares * investment.currentPrice;

    // Include only positive values in the chart
    if (currentValue > 0) {
      labels.push(investment.name);
      values.push(currentValue);
    }
  });

  return { labels, values };
}

// Create or update the allocation chart based on current portfolio data
function updateAllocationChart() {
  if (typeof Chart === "undefined") {
    return;
  }

  const { labels, values } = getAllocationData();
  const hasData = values.length > 0;

  if (!hasData) {
    chartEmptyState.style.display = "block";
    chartCanvasWrap.classList.add("is-hidden");

    if (allocationChart) {
      allocationChart.destroy();
      allocationChart = null;
    }

    return;
  }

  chartEmptyState.style.display = "none";
  chartCanvasWrap.classList.remove("is-hidden");

  const backgroundColors = labels.map((_, index) => chartColors[index % chartColors.length]);

  if (!allocationChart) {
    allocationChart = new Chart(chartCanvas, {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: backgroundColors,
            borderColor: "#ffffff",
            borderWidth: 2,
            hoverOffset: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: "#334155",
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 10,
              padding: 18,
              font: {
                size: 12
              }
            }
          },
          tooltip: {
            callbacks: {
              label: (context) => {
                const value = context.raw;
                const total = context.dataset.data.reduce((sum, item) => sum + item, 0);
                const percentage = ((value / total) * 100).toFixed(1);
                return `${context.label}: ${formatCurrency(value)} (${percentage}%)`;
              }
            }
          }
        }
      }
    });
  } else {
    allocationChart.data.labels = labels;
    allocationChart.data.datasets[0].data = values;
    allocationChart.data.datasets[0].backgroundColor = backgroundColors;
    allocationChart.update();
  }
}

// Recalculate and display summary totals
function updateSummary() {
  let totalInvested = 0;
  let totalCurrent = 0;

  investments.forEach((investment) => {
    totalInvested += investment.shares * investment.purchasePrice;
    totalCurrent += investment.shares * investment.currentPrice;
  });

  const totalGainLoss = totalCurrent - totalInvested;

  totalInvestedEl.textContent = formatCurrency(totalInvested);
  totalCurrentEl.textContent = formatCurrency(totalCurrent);
  totalGainLossEl.textContent = formatCurrency(totalGainLoss);

  // Color summary gain/loss
  totalGainLossEl.classList.remove("gain", "loss");
  totalGainLossEl.classList.add(totalGainLoss >= 0 ? "gain" : "loss");

  // Keep chart in sync with any portfolio changes
  updateAllocationChart();
}

// Clear form fields after successful add
function clearInputs() {
  nameInput.value = "";
  sharesInput.value = "";
  purchasePriceInput.value = "";
  currentPriceInput.value = "";
  nameInput.focus();
}

// Start editing one row and keep a copy in case user clicks Cancel
function startEditingRow(index) {
  editingIndex = index;
  originalRowData = { ...investments[index] };
  message.textContent = "";
  renderTable();
}

// Save edited values back into the investments array
function saveEditedRow(index) {
  const row = portfolioBody.querySelectorAll("tr")[index];

  const editedName = row.querySelector(".edit-name").value;
  const editedShares = parseFloat(row.querySelector(".edit-shares").value);
  const editedPurchasePrice = parseFloat(row.querySelector(".edit-purchase").value);
  const editedCurrentPrice = parseFloat(row.querySelector(".edit-current").value);

  const validationError = validateInputs(
    editedName,
    editedShares,
    editedPurchasePrice,
    editedCurrentPrice
  );

  if (validationError) {
    message.textContent = validationError;
    return;
  }

  investments[index] = {
    name: editedName.trim(),
    shares: editedShares,
    purchasePrice: editedPurchasePrice,
    currentPrice: editedCurrentPrice
  };

  // Save updated values after row edit
  saveInvestmentsToStorage();

  editingIndex = null;
  originalRowData = null;
  message.textContent = "";

  renderTable();
  updateSummary();
}

// Cancel editing and restore the original row values
function cancelEditingRow(index) {
  if (originalRowData) {
    investments[index] = { ...originalRowData };
  }

  editingIndex = null;
  originalRowData = null;
  message.textContent = "";
  renderTable();
}

// Handle form submit (Add Investment)
form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = nameInput.value;
  const shares = parseFloat(sharesInput.value);
  const purchasePrice = parseFloat(purchasePriceInput.value);
  const currentPrice = parseFloat(currentPriceInput.value);

  const validationError = validateInputs(name, shares, purchasePrice, currentPrice);

  if (validationError) {
    message.textContent = validationError;
    return;
  }

  // Clear validation message if input is valid
  message.textContent = "";

  // Add new investment object to array
  investments.push({
    name: name.trim(),
    shares,
    purchasePrice,
    currentPrice
  });

  // Save new investment after add
  saveInvestmentsToStorage();

  // Update UI
  renderTable();
  updateSummary();
  clearInputs();
});

// Handle table button clicks using event delegation
portfolioBody.addEventListener("click", (event) => {
  const target = event.target;

  if (!(target instanceof HTMLButtonElement)) {
    return;
  }

  const rowIndex = parseInt(target.dataset.index, 10);

  if (target.classList.contains("edit-btn")) {
    startEditingRow(rowIndex);
    return;
  }

  if (target.classList.contains("save-btn")) {
    saveEditedRow(rowIndex);
    return;
  }

  if (target.classList.contains("cancel-btn")) {
    cancelEditingRow(rowIndex);
    return;
  }

  if (target.classList.contains("delete-btn")) {
    // Remove one item at rowIndex
    investments.splice(rowIndex, 1);

    // Save updated list after delete
    saveInvestmentsToStorage();

    // If deleted row was being edited, reset edit state
    if (editingIndex === rowIndex) {
      editingIndex = null;
      originalRowData = null;
    }

    // Re-render table and summary
    renderTable();
    updateSummary();
  }
});

// Initial page setup: load saved data, then render table + totals + chart
loadInvestmentsFromStorage();
renderTable();
updateSummary();