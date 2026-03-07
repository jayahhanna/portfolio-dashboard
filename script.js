// Store all investments in an array
const investments = [];
const STORAGE_KEY = "portfolioDashboardInvestments";

// Track which row is currently being edited (only one row at a time)
let editingIndex = null;
let originalRowData = null;

// Keep one chart instance so we can update it instead of creating many charts
let allocationChart = null;

// Grab elements from the page
const form = document.getElementById("investment-form");
const message = document.getElementById("message");
const portfolioBody = document.getElementById("portfolio-body");

const totalInvestedEl = document.getElementById("total-invested");
const totalCurrentEl = document.getElementById("total-current");
const totalGainLossEl = document.getElementById("total-gain-loss");

const chartCanvas = document.getElementById("allocation-chart");
const chartEmptyState = document.getElementById("chart-empty-state");
const allocationGrid = document.getElementById("allocation-grid");
const allocationLegend = document.getElementById("allocation-legend");

const colorPickerInput = document.getElementById("investment-color");
const colorCodeText = document.getElementById("color-code");

// Input fields
const nameInput = document.getElementById("name");
const sharesInput = document.getElementById("shares");
const purchasePriceInput = document.getElementById("purchase-price");
const currentPriceInput = document.getElementById("current-price");

const fallbackColors = [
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

// Show selected color code next to color input
colorPickerInput.addEventListener("input", () => {
  colorCodeText.textContent = colorPickerInput.value.toUpperCase();
});

// Helper: format number with US thousands separators and 2 decimals
function formatNumber(value) {
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// Helper: format number as currency for display only
function formatCurrency(value) {
  const amount = Number(value);
  const sign = amount < 0 ? "-" : "";
  return `${sign}$${formatNumber(Math.abs(amount))}`;
}

// Helper: create a fallback color based on row index
function getFallbackColor(index) {
  return fallbackColors[index % fallbackColors.length];
}

// Save investments array to localStorage
function saveInvestmentsToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(investments));
}

// Load saved investments from localStorage on startup
function loadInvestmentsFromStorage() {
  const savedData = localStorage.getItem(STORAGE_KEY);

  if (!savedData) return;

  try {
    const parsedData = JSON.parse(savedData);

    if (!Array.isArray(parsedData)) return;

    investments.length = 0;

    parsedData.forEach((item, index) => {
      investments.push({
        name: String(item.name || "").trim(),
        shares: Number(item.shares),
        purchasePrice: Number(item.purchasePrice),
        currentPrice: Number(item.currentPrice),
        color: typeof item.color === "string" && item.color ? item.color : getFallbackColor(index)
      });
    });
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// Validate form/row input before add/save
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

// Build one table row
function createRow(investment, index) {
  const totalCost = investment.shares * investment.purchasePrice;
  const currentValue = investment.shares * investment.currentPrice;
  const gainLoss = currentValue - totalCost;
  const gainLossClass = gainLoss >= 0 ? "gain" : "loss";
  const row = document.createElement("tr");

  if (editingIndex === index) {
    row.innerHTML = `
      <td><input type="text" class="row-input edit-name" value="${investment.name}" /></td>
      <td><input type="number" class="row-input edit-shares" min="0" step="any" value="${investment.shares}" /></td>
      <td><input type="number" class="row-input edit-purchase" min="0" step="any" value="${investment.purchasePrice}" /></td>
      <td><input type="number" class="row-input edit-current" min="0" step="any" value="${investment.currentPrice}" /></td>
      <td><input type="color" class="row-input edit-color" value="${investment.color}" /></td>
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

  row.innerHTML = `
    <td>${investment.name}</td>
    <td>${investment.shares}</td>
    <td>${formatCurrency(investment.purchasePrice)}</td>
    <td>${formatCurrency(investment.currentPrice)}</td>
    <td><span class="color-swatch" style="background:${investment.color}"></span></td>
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

// Render all table rows
function renderTable() {
  portfolioBody.innerHTML = "";

  investments.forEach((investment, index) => {
    const row = createRow(investment, index);
    portfolioBody.appendChild(row);
  });
}

// Build chart data using current value (shares * current price)
function getAllocationData() {
  const labels = [];
  const values = [];
  const colors = [];

  investments.forEach((investment, index) => {
    const currentValue = investment.shares * investment.currentPrice;

    if (currentValue > 0) {
      labels.push(investment.name);
      values.push(currentValue);
      colors.push(investment.color || getFallbackColor(index));
    }
  });

  return { labels, values, colors };
}

// Build right-side visible legend with name + color + percentage
function renderAllocationLegend(labels, values, colors) {
  allocationLegend.innerHTML = "";

  const total = values.reduce((sum, value) => sum + value, 0);

  labels.forEach((label, index) => {
    const percent = total > 0 ? ((values[index] / total) * 100).toFixed(1) : "0.0";

    const item = document.createElement("li");
    item.innerHTML = `
      <span class="legend-dot" style="background:${colors[index]}"></span>
      <span class="legend-name" title="${label}">${label}</span>
      <span class="legend-percent">${percent}%</span>
    `;

    allocationLegend.appendChild(item);
  });
}

// Render or update doughnut chart with always-visible percentage labels
function updateAllocationChart() {
  if (typeof Chart === "undefined") return;

  const { labels, values, colors } = getAllocationData();
  const hasData = values.length > 0;

  if (!hasData) {
    chartEmptyState.style.display = "grid";
    allocationGrid.classList.add("is-hidden");

    if (allocationChart) {
      allocationChart.destroy();
      allocationChart = null;
    }

    allocationLegend.innerHTML = "";
    return;
  }

  chartEmptyState.style.display = "none";
  allocationGrid.classList.remove("is-hidden");

  renderAllocationLegend(labels, values, colors);

  const total = values.reduce((sum, value) => sum + value, 0);

  if (!allocationChart) {
    allocationChart = new Chart(chartCanvas, {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderColor: "#ffffff",
            borderWidth: 2,
            hoverOffset: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "58%",
        plugins: {
          legend: {
            display: false
          },
          // These tooltips are optional; percentages are already always visible
          tooltip: {
            callbacks: {
              label: (context) => {
                const value = context.raw;
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : "0.0";
                return `${context.label}: ${formatCurrency(value)} (${percentage}%)`;
              }
            }
          },
          // Always-visible percentage labels on doughnut slices
          datalabels: {
            color: "#223248",
            font: {
              weight: "700",
              size: 11
            },
            formatter: (value, context) => {
              const sum = context.dataset.data.reduce((acc, num) => acc + num, 0);
              const percentage = sum > 0 ? (value / sum) * 100 : 0;
              return `${percentage.toFixed(1)}%`;
            }
          }
        }
      },
      plugins: [ChartDataLabels]
    });
  } else {
    allocationChart.data.labels = labels;
    allocationChart.data.datasets[0].data = values;
    allocationChart.data.datasets[0].backgroundColor = colors;
    allocationChart.update();
  }
}

// Recalculate summary totals and update cards + chart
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

  totalGainLossEl.classList.remove("gain", "loss");
  totalGainLossEl.classList.add(totalGainLoss >= 0 ? "gain" : "loss");

  updateAllocationChart();
}

// Reset add form after successful add
function clearInputs() {
  nameInput.value = "";
  sharesInput.value = "";
  purchasePriceInput.value = "";
  currentPriceInput.value = "";
  colorPickerInput.value = "#3B82F6";
  colorCodeText.textContent = "#3B82F6";
  nameInput.focus();
}

// Start editing one row and keep a copy for Cancel
function startEditingRow(index) {
  editingIndex = index;
  originalRowData = { ...investments[index] };
  message.textContent = "";
  renderTable();
}

// Save edited row values (including custom color)
function saveEditedRow(index) {
  const row = portfolioBody.querySelectorAll("tr")[index];

  const editedName = row.querySelector(".edit-name").value;
  const editedShares = parseFloat(row.querySelector(".edit-shares").value);
  const editedPurchasePrice = parseFloat(row.querySelector(".edit-purchase").value);
  const editedCurrentPrice = parseFloat(row.querySelector(".edit-current").value);
  const editedColor = row.querySelector(".edit-color").value;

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
    currentPrice: editedCurrentPrice,
    color: editedColor
  };

  // Save to localStorage after edit
  saveInvestmentsToStorage();

  editingIndex = null;
  originalRowData = null;
  message.textContent = "";

  renderTable();
  updateSummary();
}

// Cancel editing and restore original row values
function cancelEditingRow(index) {
  if (originalRowData) {
    investments[index] = { ...originalRowData };
  }

  editingIndex = null;
  originalRowData = null;
  message.textContent = "";
  renderTable();
}

// Add investment handler
form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = nameInput.value;
  const shares = parseFloat(sharesInput.value);
  const purchasePrice = parseFloat(purchasePriceInput.value);
  const currentPrice = parseFloat(currentPriceInput.value);
  const color = colorPickerInput.value;

  const validationError = validateInputs(name, shares, purchasePrice, currentPrice);

  if (validationError) {
    message.textContent = validationError;
    return;
  }

  message.textContent = "";

  investments.push({
    name: name.trim(),
    shares,
    purchasePrice,
    currentPrice,
    color
  });

  // Save to localStorage after add
  saveInvestmentsToStorage();

  renderTable();
  updateSummary();
  clearInputs();
});

// Edit/Delete/Save/Cancel handlers
portfolioBody.addEventListener("click", (event) => {
  const target = event.target;

  if (!(target instanceof HTMLButtonElement)) return;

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
    investments.splice(rowIndex, 1);

    // Save to localStorage after delete
    saveInvestmentsToStorage();

    if (editingIndex === rowIndex) {
      editingIndex = null;
      originalRowData = null;
    }

    renderTable();
    updateSummary();
  }
});

// Initial load: fetch saved data, render table, totals, and chart
loadInvestmentsFromStorage();
renderTable();
updateSummary();