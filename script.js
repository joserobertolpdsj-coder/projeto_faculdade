// ----- Database & State Management -----
let items = JSON.parse(localStorage.getItem('lar_batista_items')) || [];
let transactions = JSON.parse(localStorage.getItem('lar_batista_transactions')) || [];
let currentCategory = 'Todos';

function saveData() {
    localStorage.setItem('lar_batista_items', JSON.stringify(items));
    localStorage.setItem('lar_batista_transactions', JSON.stringify(transactions));
}

function calcQuantity(itemId) {
    let q = 0;
    transactions.forEach(t => {
        if(t.itemId === itemId) {
            if(t.type === 'in') q += parseInt(t.quantity);
            if(t.type === 'out') q -= parseInt(t.quantity);
        }
    });
    return q;
}

// ----- Initial Render -----
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(today.getDate() - 30);
    
    document.getElementById('filterStartDate').value = thirtyDaysAgo.toISOString().split('T')[0];
    document.getElementById('filterEndDate').value = today.toISOString().split('T')[0];

    updateDashboard();
    toggleSectorFields();
});

function applyDateFilter() {
    if(currentCategory === 'RelatorioSemanal') {
        showReport();
    } else {
        updateDashboard();
    }
}

// ----- UI Navigation -----
function filterCategory(cat) {
    currentCategory = cat;
    
    // Update Title
    document.getElementById('page-title').innerText = cat === 'Todos' ? 'Estoque Geral' : `Setor: ${cat}`;
    
    // Update Sidebar Active state
    document.querySelectorAll('.nav-links button').forEach(btn => btn.classList.remove('active'));
    event.currentTarget.classList.add('active');
    
    document.getElementById('inventoryView').style.display = 'block';
    document.getElementById('reportView').style.display = 'none';
    
    updateDashboard();
}

function showReport() {
    currentCategory = 'RelatorioSemanal';
    document.getElementById('page-title').innerText = 'Relatório e Extratos';
    
    document.querySelectorAll('.nav-links button').forEach(btn => btn.classList.remove('active'));
    event.currentTarget.classList.add('active');
    
    document.getElementById('inventoryView').style.display = 'none';
    document.getElementById('reportView').style.display = 'block';
    
    const startStr = document.getElementById('filterStartDate').value;
    const endStr = document.getElementById('filterEndDate').value;
    const startDate = startStr ? new Date(startStr + 'T00:00:00') : new Date('2000-01-01');
    const endDate = endStr ? new Date(endStr + 'T23:59:59') : new Date();
    
    let totalIn = {};
    let totalOut = {};
    let totalSpent = 0;
    
    const tbody = document.getElementById('report-table-body');
    tbody.innerHTML = '';
    
    const recentTransactions = transactions
        .filter(t => {
            const d = new Date(t.date);
            return d >= startDate && d <= endDate;
        })
        .sort((a, b) => new Date(b.date) - new Date(a.date));
        
    if(recentTransactions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-state"><i class="fa-solid fa-calendar-xmark"></i><br>Nenhuma movimentação no período selecionado.</td></tr>`;
    }

    recentTransactions.forEach(t => {
        const item = items.find(i => i.id === t.itemId);
        if(!item) return;

        if(t.type === 'in') {
            totalIn[item.unit || 'UN'] = (totalIn[item.unit || 'UN'] || 0) + parseInt(t.quantity);
            totalSpent += (t.totalPrice || 0);
        }
        if(t.type === 'out') totalOut[item.unit || 'UN'] = (totalOut[item.unit || 'UN'] || 0) + parseInt(t.quantity);

        const dateObj = new Date(t.date);
        const dateStr = dateObj.toLocaleDateString() + ' às ' + dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        const typeHtml = t.type === 'in' 
            ? `<span class="tag tag-status-normal"><i class="fa-solid fa-arrow-right-to-bracket"></i> Entrada</span>`
            : `<span class="tag tag-status-critical" style="color: var(--danger);"><i class="fa-solid fa-arrow-right-from-bracket"></i> Retirada</span>`;

        const costStr = t.totalPrice ? (t.totalPrice).toLocaleString('pt-BR', {style:'currency', currency:'BRL'}) : '-';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color: var(--text-muted); font-size: 0.9em;">${dateStr}</td>
            <td><strong>${item.name}</strong> <span class="tag tag-setor-${item.sector.toLowerCase()}" style="font-size: 0.7em; padding: 0.15rem 0.5rem; margin-left: 0.5rem;">${item.sector}</span></td>
            <td>${typeHtml}</td>
            <td><strong>${t.quantity} <span style="font-size: 0.8em; opacity: 0.8;">${item.unit || ''}</span></strong></td>
            <td style="color: #8b5cf6; font-weight: 500;">${costStr}</td>
        `;
        tbody.appendChild(tr);
    });

    const formatStats = (obj) => {
        const keys = Object.keys(obj);
        if(keys.length === 0) return '0';
        return keys.map(k => `${obj[k]} ${k}`).join('\n');
    };

    document.getElementById('rep-total-in').innerText = formatStats(totalIn);
    document.getElementById('rep-total-out').innerText = formatStats(totalOut);
    document.getElementById('rep-total-gasto').innerText = totalSpent.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});

    const unitsGroup = [...new Set([...Object.keys(totalIn), ...Object.keys(totalOut)])];
    const dataIn = unitsGroup.map(u => totalIn[u] || 0);
    const dataOut = unitsGroup.map(u => totalOut[u] || 0);

    // Draw Chart
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    if(window.weeklyChartInstance) {
        window.weeklyChartInstance.destroy();
    }
    window.weeklyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: unitsGroup.length > 0 ? unitsGroup : ['(Sem Dados)'],
            datasets: [
                {
                    label: 'Entradas na Semana',
                    data: dataIn,
                    backgroundColor: 'rgba(16, 185, 129, 0.6)',
                    borderColor: '#10b981',
                    borderWidth: 2,
                    borderRadius: 4
                },
                {
                    label: 'Retiradas na Semana',
                    data: dataOut,
                    backgroundColor: 'rgba(239, 68, 68, 0.6)',
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                },
                x: {
                    ticks: { color: '#94a3b8', font: { weight: 'bold' } },
                    grid: { display: false }
                }
            }
        }
    });
}

// ----- UI Rendering & Calculations -----
function updateDashboard() {
    let filteredItems = currentCategory === 'Todos' 
        ? items 
        : items.filter(i => i.sector === currentCategory);

    const tbody = document.getElementById('inventory-table-body');
    tbody.innerHTML = '';
    
    let entradasMes = {};
    let retiradasMes = {};
    let totalSpentPeriod = 0;

    // Calc period stats
    const startStr = document.getElementById('filterStartDate').value;
    const endStr = document.getElementById('filterEndDate').value;
    const startDate = startStr ? new Date(startStr + 'T00:00:00') : new Date('2000-01-01');
    const endDate = endStr ? new Date(endStr + 'T23:59:59') : new Date();
    
    transactions.forEach(t => {
        const d = new Date(t.date);
        const item = items.find(i => i.id === t.itemId);
        if(!item) return;

        if (currentCategory !== 'Todos' && item.sector !== currentCategory) return;

        if(d >= startDate && d <= endDate) {
            if(t.type === 'in') {
                entradasMes[item.unit || 'UN'] = (entradasMes[item.unit || 'UN'] || 0) + parseInt(t.quantity);
                totalSpentPeriod += (t.totalPrice || 0);
            }
            if(t.type === 'out') retiradasMes[item.unit || 'UN'] = (retiradasMes[item.unit || 'UN'] || 0) + parseInt(t.quantity);
        }
    });

    if(filteredItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty-state"><i class="fa-solid fa-box-open"></i><br>Nenhum item cadastrado nesta categoria.</td></tr>`;
    }

    filteredItems.forEach(item => {
        const currentQty = calcQuantity(item.id);

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <strong>${item.name}</strong>
                ${item.dosage ? `<div style="font-size: 0.8rem; color: var(--text-muted);">${item.dosage}</div>` : ''}
            </td>
            <td>
                <span class="tag tag-setor-${item.sector.toLowerCase()}">${item.sector}</span>
            </td>
            <td>
                <strong>${currentQty} <span style="font-size: 0.8em; opacity: 0.8;">${item.unit || ''}</span></strong>
            </td>
            <td class="td-actions">
                <button class="btn btn-primary" onclick="openMovimentacao('${item.id}', 'in', '${item.name}')" style="padding: 0.5rem 1rem; font-size: 0.85rem;">
                    <i class="fa-solid fa-arrow-right-to-bracket"></i> Entrada
                </button>
                <button class="btn btn-danger" onclick="openMovimentacao('${item.id}', 'out', '${item.name}')" style="padding: 0.5rem 1rem; font-size: 0.85rem;">
                    <i class="fa-solid fa-arrow-right-from-bracket"></i> Retirada
                </button>
                <button class="btn btn-outline" title="Excluir Produto" onclick="deleteItem('${item.id}')" style="padding: 0.5rem 1rem; font-size: 0.85rem; border-color: rgba(239, 68, 68, 0.4); color: var(--danger);">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    const formatStats = (obj) => {
        const keys = Object.keys(obj);
        if(keys.length === 0) return '0';
        return keys.map(k => `${obj[k]} ${k}`).join('\n');
    };

    // Update Stats
    document.getElementById('stat-total-items').innerText = filteredItems.length;
    document.getElementById('stat-entradas').innerText = formatStats(entradasMes);
    document.getElementById('stat-retiradas').innerText = formatStats(retiradasMes);
    document.getElementById('stat-gasto').innerText = totalSpentPeriod.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
}

// ----- Modals & Forms -----
function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    
    if(id === 'movimentacaoModal') document.getElementById('formMovimentacao').reset();
    if(id === 'newItemModal') {
        document.getElementById('formNewItem').reset();
        toggleSectorFields();
    }
}

function toggleSectorFields() {
    const sector = document.getElementById('itemSector').value;
    const divDosage = document.getElementById('divItemDosage');
    const unitSelect = document.getElementById('itemUnit');
    
    if(sector === 'Enfermagem') {
        divDosage.style.display = 'block';
        unitSelect.value = 'Caixas';
    } else {
        divDosage.style.display = 'none';
        document.getElementById('itemDosage').value = '';
        if(sector === 'Cozinha') unitSelect.value = 'Kg';
        else unitSelect.value = 'Unidades';
    }
}

function submitNewItem() {
    const name = document.getElementById('itemName').value.trim();
    const sector = document.getElementById('itemSector').value;
    const unit = document.getElementById('itemUnit').value;
    const dosage = document.getElementById('itemDosage').value.trim();
    const initialQty = parseInt(document.getElementById('itemInitial').value) || 0;
    const initialPrice = parseFloat(document.getElementById('itemInitialPrice').value) || 0;

    if(!name || isNaN(initialQty)) {
        alert("Preencha todos os campos corretamente.");
        return;
    }

    const newItem = {
        id: 'item_' + Date.now(),
        name,
        sector,
        unit,
        dosage
    };

    items.push(newItem);
    
    if (initialQty > 0) {
        transactions.push({
            id: 'trans_' + Date.now(),
            itemId: newItem.id,
            type: 'in',
            quantity: initialQty,
            unitPrice: initialPrice,
            totalPrice: initialQty * initialPrice,
            date: new Date().toISOString()
        });
    }

    saveData();
    closeModal('newItemModal');
    updateDashboard();
}

function openMovimentacao(itemId, type, itemName) {
    document.getElementById('mov-itemId').value = itemId;
    document.getElementById('mov-type').value = type;
    
    const title = document.getElementById('movimentacaoTitle');
    const btn = document.getElementById('btnConfirmMov');
    
    if(type === 'in') {
        title.innerText = `Entrada: ${itemName}`;
        btn.innerHTML = `<i class="fa-solid fa-arrow-right-to-bracket"></i> Adicionar`;
        btn.className = "btn btn-primary";
        
        document.getElementById('divMovPrice').style.display = 'block';
        const item = items.find(i => i.id === itemId);
        document.getElementById('mov-price-hint').innerText = `O valor inserido será multiplicado pela quantidade de ${item.unit || 'Unidades'}.`;
    } else {
        title.innerText = `Retirada: ${itemName}`;
        btn.innerHTML = `<i class="fa-solid fa-arrow-right-from-bracket"></i> Retirar`;
        btn.className = "btn btn-danger";
        document.getElementById('divMovPrice').style.display = 'none';
    }
    
    openModal('movimentacaoModal');
}
function deleteItem(itemId) {
    if(!confirm("Tem certeza que deseja excluir este produto do estoque? Todas as movimentações dele também serão apagadas.")) {
        return;
    }
    
    // Remove Item
    items = items.filter(item => item.id !== itemId);
    
    // Remove associatted transactions
    transactions = transactions.filter(t => t.itemId !== itemId);
    
    saveData();
    updateDashboard();
}

document.getElementById('btnConfirmMov').addEventListener('click', () => {
    const itemId = document.getElementById('mov-itemId').value;
    const type = document.getElementById('mov-type').value;
    const qty = parseInt(document.getElementById('mov-quantity').value);
    const priceUnit = parseFloat(document.getElementById('mov-price').value) || 0;

    if(isNaN(qty) || qty <= 0) {
        alert("Insira uma quantidade válida maior que zero.");
        return;
    }

    // Check if there is enough to remove
    const currentQty = calcQuantity(itemId);
    if(type === 'out' && qty > currentQty) {
        alert(`Impossível retirar ${qty}. O saldo atual é de ${currentQty}.`);
        return;
    }

    const newTransaction = {
        id: 'trans_' + Date.now(),
        itemId,
        type,
        quantity: qty,
        unitPrice: type === 'in' ? priceUnit : 0,
        totalPrice: type === 'in' ? (priceUnit * qty) : 0,
        date: new Date().toISOString()
    };

    transactions.push(newTransaction);
    saveData();
    closeModal('movimentacaoModal');
    updateDashboard();
});
