let members = JSON.parse(localStorage.getItem('expenseMembers') || '[]');
let expenses = JSON.parse(localStorage.getItem('expenseList') || '[]');

const memberList = document.getElementById('memberList');
const expenseList = document.getElementById('expenseList');
const balancesDiv = document.getElementById('balances');
const settlementsDiv = document.getElementById('settlements');
const splitTypeSelect = document.getElementById('splitType');
const customSharesDiv = document.getElementById('customShares');

function saveData() {
  localStorage.setItem('expenseMembers', JSON.stringify(members));
  localStorage.setItem('expenseList', JSON.stringify(expenses));
  render();
}

function render() {
  // Members
  memberList.innerHTML = members.map(m => `
    <li>${m} <button onclick="removeMember('${m}')">❌</button></li>
  `).join('');

  // Expenses
  expenseList.innerHTML = expenses.map(e => `
    <li>
      <div>
        <strong>${e.title}</strong> - $${e.amount.toFixed(2)} by ${e.paidBy}
        (${e.splitType})
      </div>
      <button onclick="deleteExpense(${e.id})">🗑️</button>
    </li>
  `).join('');

  // Dropdown
  const select = document.getElementById('expensePaidBy');
  select.innerHTML = '<option value="">Select who paid</option>' +
    members.map(m => `<option value="${m}">${m}</option>`).join('');

  updateLedger();
}

// Add member
document.getElementById('addMember').onclick = () => {
  const name = document.getElementById('memberName').value.trim();
  if (!name || members.includes(name)) return alert('Invalid or duplicate name.');
  members.push(name);
  document.getElementById('memberName').value = '';
  saveData();
};

function removeMember(name) {
  if (confirm(`Remove ${name}?`)) {
    members = members.filter(m => m !== name);
    expenses = expenses.filter(e => e.paidBy !== name);
    saveData();
  }
}

// Show/hide expense form
document.getElementById('showExpenseForm').onclick = () => {
  document.getElementById('expenseForm').classList.remove('hidden');
  document.getElementById('showExpenseForm').classList.add('hidden');
};
document.getElementById('cancelExpense').onclick = () => {
  document.getElementById('expenseForm').classList.add('hidden');
  document.getElementById('showExpenseForm').classList.remove('hidden');
};

// Custom split toggle
splitTypeSelect.onchange = () => {
  if (splitTypeSelect.value === 'custom') {
    customSharesDiv.classList.remove('hidden');
    customSharesDiv.innerHTML = members.map(m => `
      <div>
        ${m}: <input type="number" id="share-${m}" placeholder="%" min="0" max="100" />
      </div>
    `).join('');
  } else {
    customSharesDiv.classList.add('hidden');
    customSharesDiv.innerHTML = '';
  }
};

// Add expense
document.getElementById('expenseForm').onsubmit = (e) => {
  e.preventDefault();
  const title = document.getElementById('expenseTitle').value.trim();
  const amount = parseFloat(document.getElementById('expenseAmount').value);
  const paidBy = document.getElementById('expensePaidBy').value;
  const splitType = document.getElementById('splitType').value;

  if (!title || !amount || !paidBy) return alert('Fill all fields.');

  let customShares = null;
  if (splitType === 'custom') {
    customShares = {};
    let total = 0;
    members.forEach(m => {
      const val = parseFloat(document.getElementById(`share-${m}`).value || 0);
      total += val;
      customShares[m] = val;
    });
    if (Math.round(total) !== 100) return alert('Custom shares must total 100%.');
  }

  expenses.push({
    id: Date.now(),
    title,
    amount,
    paidBy,
    splitType,
    customShares
  });

  document.getElementById('expenseForm').reset();
  document.getElementById('expenseForm').classList.add('hidden');
  document.getElementById('showExpenseForm').classList.remove('hidden');
  saveData();
};

// Delete expense
function deleteExpense(id) {
  expenses = expenses.filter(e => e.id !== id);
  saveData();
}

// Ledger calculation
function updateLedger() {
  const balances = {};
  members.forEach(m => balances[m] = 0);

  expenses.forEach(expense => {
    if (expense.splitType === 'equal') {
      const share = expense.amount / members.length;
      members.forEach(m => {
        if (m === expense.paidBy) balances[m] += expense.amount - share;
        else balances[m] -= share;
      });
    } else if (expense.splitType === 'custom') {
      members.forEach(m => {
        const percent = expense.customShares[m] || 0;
        const share = expense.amount * (percent / 100);
        if (m === expense.paidBy) balances[m] += expense.amount - share;
        else balances[m] -= share;
      });
    }
  });

  balancesDiv.innerHTML = Object.entries(balances)
    .map(([m, b]) => `<p>${m}: ${b > 0 ? '+' : ''}${b.toFixed(2)}</p>`)
    .join('');

  const settlements = calculateSettlements(balances);
  settlementsDiv.innerHTML = settlements.length === 0
    ? `<p>🎉 All settled!</p>`
    : settlements.map(s => `<p>${s.from} → ${s.to}: $${s.amount.toFixed(2)}</p>`).join('');
}

function calculateSettlements(balances) {
  const creditors = Object.entries(balances).filter(([_, b]) => b > 0);
  const debtors = Object.entries(balances).filter(([_, b]) => b < 0);
  const settlements = [];
  let i = 0, j = 0;
  while (i < creditors.length && j < debtors.length) {
    const [cName, cBal] = creditors[i];
    const [dName, dBal] = debtors[j];
    const amt = Math.min(cBal, -dBal);
    settlements.push({ from: dName, to: cName, amount: amt });
    creditors[i][1] -= amt;
    debtors[j][1] += amt;
    if (creditors[i][1] < 0.01) i++;
    if (debtors[j][1] > -0.01) j++;
  }
  return settlements;
}

// CSV export
document.getElementById('export').onclick = () => {
  let csv = 'Member,Balance\n';
  members.forEach(m => {
    const b = calculateBalances()[m] || 0;
    csv += `${m},${b}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ledger.csv';
  a.click();
};

function calculateBalances() {
  const result = {};
  members.forEach(m => result[m] = 0);
  expenses.forEach(exp => {
    const share = exp.amount / members.length;
    members.forEach(m => {
      if (m === exp.paidBy) result[m] += exp.amount - share;
      else result[m] -= share;
    });
  });
  return result;
}

// Buttons
document.getElementById('sample').onclick = () => {
  members = ['Alice', 'Bob', 'Charlie', 'Diana'];
  expenses = [
    { id: 1, title: 'Dinner', amount: 120, paidBy: 'Alice', splitType: 'equal' },
    { id: 2, title: 'Movie', amount: 60, paidBy: 'Bob', splitType: 'equal' }
  ];
  saveData();
};
document.getElementById('clear').onclick = () => {
  if (confirm('Clear all data?')) {
    members = [];
    expenses = [];
    saveData();
  }
};

render();
