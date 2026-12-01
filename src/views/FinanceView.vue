<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../services/api'
import Swal from 'sweetalert2'
import {
       Wallet, TrendingUp, TrendingDown, ArrowLeftRight,
       CreditCard, Receipt, Plus, Search, RefreshCw,
       CheckCircle, XCircle, CalendarDays, Landmark,
       CircleDollarSign, Clock, Eye, Ban, Pencil,
       ChevronRight
} from 'lucide-vue-next'

const activeTab = ref('overview')
const loading = ref(false)

const accounts = ref([])
const transactions = ref([])
const payables = ref([])
const cards = ref([])
const cardPurchases = ref([])

const filters = ref({
       type: '',
       status: '',
       category: '',
       startDate: '',
       endDate: '',
       payableStatus: '',
       payableSearch: ''
})

const tabs = [
       { id: 'overview', label: 'Visão geral', icon: Wallet },
       { id: 'transactions', label: 'Transações', icon: ArrowLeftRight },
       { id: 'payables', label: 'Contas a pagar', icon: Receipt },
       { id: 'cards', label: 'Cartões', icon: CreditCard }
]

const money = value => Number(value || 0).toLocaleString('pt-BR', {
       style: 'currency',
       currency: 'BRL'
})

const date = value => {
       if (!value) return '—'
       return new Date(value).toLocaleDateString('pt-BR')
}

const dateTime = value => {
       if (!value) return '—'
       return new Date(value).toLocaleString('pt-BR')
}

const activeAccounts = computed(() =>
       accounts.value.filter(account => account.isActive)
)

const totalIncome = computed(() =>
       transactions.value
              .filter(item => item.type === 'INCOME' && item.status === 'PAID')
              .reduce((sum, item) => sum + Number(item.amount), 0)
)

const totalExpense = computed(() =>
       transactions.value
              .filter(item => item.type === 'EXPENSE' && item.status === 'PAID')
              .reduce((sum, item) => sum + Number(item.amount), 0)
)

const pendingIncome = computed(() =>
       transactions.value
              .filter(item => item.type === 'INCOME' && item.status === 'PENDING')
              .reduce((sum, item) => sum + Number(item.amount), 0)
)

const pendingExpense = computed(() =>
       transactions.value
              .filter(item => item.type === 'EXPENSE' && item.status === 'PENDING')
              .reduce((sum, item) => sum + Number(item.amount), 0)
)

const payablePending = computed(() =>
       payables.value
              .filter(item => ['PENDING', 'PARTIALLY_PAID', 'OVERDUE'].includes(item.status))
              .reduce((sum, item) =>
                     sum + Math.max(0, Number(item.totalAmount) - Number(item.paidAmount)), 0)
)

const overduePayables = computed(() =>
       payables.value.filter(item => item.status === 'OVERDUE').length
)

const filteredTransactions = computed(() => transactions.value)

const filteredPayables = computed(() => payables.value)

const formatStatus = status => ({
       PENDING: 'Pendente',
       PAID: 'Pago',
       CANCELLED: 'Cancelado',
       PARTIALLY_PAID: 'Parcialmente pago',
       OVERDUE: 'Atrasado'
}[status] || status)

const formatType = type => ({
       INCOME: 'Entrada',
       EXPENSE: 'Saída',
       CREDIT: 'Crédito',
       DEBIT: 'Débito',
       PIX: 'Pix',
       CASH: 'Dinheiro',
       CREDIT_CARD: 'Crédito',
       DEBIT_CARD: 'Débito',
       OTHER: 'Outro'
}[type] || type)

const statusClass = status => ({
       PAID: 'success',
       PENDING: 'warning',
       PARTIALLY_PAID: 'info',
       OVERDUE: 'danger',
       CANCELLED: 'muted'
}[status] || 'muted')

function showError(error) {
       Swal.fire({
              icon: 'error',
              title: 'Não foi possível concluir',
              text: error.response?.data?.message || error.message || 'Ocorreu um erro inesperado.',
              background: '#171b26',
              color: '#fff'
       })
}

function notify(message) {
       Swal.fire({
              toast: true,
              position: 'top-end',
              icon: 'success',
              title: message,
              showConfirmButton: false,
              timer: 2500,
              background: '#171b26',
              color: '#fff'
       })
}

async function loadAll() {
       loading.value = true

       try {
              const [
                     accountsResponse,
                     transactionsResponse,
                     payablesResponse,
                     cardsResponse,
                     purchasesResponse
              ] = await Promise.all([
                     api.get('/finance/accounts'),
                     api.get('/finance/transactions'),
                     api.get('/finance/payables'),
                     api.get('/finance/cards'),
                     api.get('/finance/card-purchases')
              ])

              accounts.value = accountsResponse.data.data || []
              transactions.value = transactionsResponse.data.data || []
              payables.value = payablesResponse.data.data || []
              cards.value = cardsResponse.data.data || []
              cardPurchases.value = purchasesResponse.data.data || []
       } catch (error) {
              showError(error)
       } finally {
              loading.value = false
       }
}

async function loadTransactions() {
       loading.value = true

       try {
              const params = Object.fromEntries(
                     Object.entries(filters.value).filter(([key, value]) =>
                            ['type', 'status', 'category', 'startDate', 'endDate'].includes(key) && value
                     )
              )

              const response = await api.get('/finance/transactions', { params })
              transactions.value = response.data.data || []
       } catch (error) {
              showError(error)
       } finally {
              loading.value = false
       }
}

async function loadPayables() {
       loading.value = true

       try {
              const params = {}

              if (filters.value.payableStatus) {
                     params.status = filters.value.payableStatus
              }

              if (filters.value.payableSearch) {
                     params.search = filters.value.payableSearch
              }

              const response = await api.get('/finance/payables', { params })
              payables.value = response.data.data || []
       } catch (error) {
              showError(error)
       } finally {
              loading.value = false
       }
}

// ==========================================
// CONTAS FINANCEIRAS
// ==========================================

async function accountForm(account = null) {
       const result = await Swal.fire({
              title: account ? 'Editar conta financeira' : 'Nova conta financeira',
              background: '#171b26',
              color: '#fff',
              html: `
      <input id="account-name" class="swal2-input" placeholder="Nome da conta"
        value="${account?.name || ''}">
      <textarea id="account-description" class="swal2-textarea"
        placeholder="Descrição (opcional)">${account?.description || ''}</textarea>
    `,
              showCancelButton: true,
              confirmButtonText: account ? 'Salvar alterações' : 'Cadastrar conta',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const name = document.getElementById('account-name').value.trim()
                     const description = document.getElementById('account-description').value.trim()

                     if (name.length < 2) {
                            Swal.showValidationMessage('Informe um nome com pelo menos 2 caracteres.')
                            return false
                     }

                     return { name, description: description || null }
              }
       })

       if (!result.isConfirmed) return

       try {
              if (account) {
                     await api.put(`/finance/accounts/${account.id}`, result.value)
                     notify('Conta atualizada.')
              } else {
                     await api.post('/finance/accounts', result.value)
                     notify('Conta cadastrada.')
              }

              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function deactivateAccount(account) {
       const result = await Swal.fire({
              title: 'Desativar conta?',
              text: `A conta "${account.name}" deixará de ficar disponível.`,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Desativar',
              cancelButtonText: 'Cancelar',
              background: '#171b26',
              color: '#fff'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/finance/accounts/${account.id}/deactivate`)
              notify('Conta desativada.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

// ==========================================
// TRANSAÇÕES
// ==========================================

async function transactionForm() {
       const accountOptions = activeAccounts.value
              .map(account => `<option value="${account.id}">${account.name}</option>`)
              .join('')

       const result = await Swal.fire({
              title: 'Nova transação',
              background: '#171b26',
              color: '#fff',
              width: 600,
              html: `
      <select id="transaction-type" class="swal2-select">
        <option value="INCOME">Entrada</option>
        <option value="EXPENSE">Saída</option>
      </select>
      <input id="transaction-description" class="swal2-input"
        placeholder="Descrição">
      <input id="transaction-amount" type="number" min="0.01" step="0.01"
        class="swal2-input" placeholder="Valor (R$)">
      <input id="transaction-category" class="swal2-input"
        placeholder="Categoria (opcional)">
      <select id="transaction-account" class="swal2-select">
        <option value="">Sem conta vinculada</option>
        ${accountOptions}
      </select>
      <select id="transaction-status" class="swal2-select">
        <option value="PENDING">Pendente</option>
        <option value="PAID">Pago</option>
      </select>
      <label style="display:block;text-align:left;margin:12px 18px 4px">Vencimento (opcional)</label>
      <input id="transaction-due" type="date" class="swal2-input">
    `,
              showCancelButton: true,
              confirmButtonText: 'Cadastrar transação',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const description = document.getElementById('transaction-description').value.trim()
                     const amount = Number(document.getElementById('transaction-amount').value)

                     if (description.length < 2 || !Number.isFinite(amount) || amount <= 0) {
                            Swal.showValidationMessage('Informe uma descrição e um valor válido.')
                            return false
                     }

                     const dueDate = document.getElementById('transaction-due').value

                     return {
                            type: document.getElementById('transaction-type').value,
                            description,
                            amount,
                            category: document.getElementById('transaction-category').value.trim() || null,
                            accountId: document.getElementById('transaction-account').value || null,
                            status: document.getElementById('transaction-status').value,
                            dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              await api.post('/finance/transactions', result.value)
              notify('Transação cadastrada.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function changeTransactionStatus(transaction, status) {
       const result = await Swal.fire({
              title: status === 'PAID' ? 'Marcar como pago?' : 'Voltar para pendente?',
              text: transaction.description,
              icon: 'question',
              showCancelButton: true,
              confirmButtonText: 'Confirmar',
              cancelButtonText: 'Cancelar',
              background: '#171b26',
              color: '#fff'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/finance/transactions/${transaction.id}/status`, { status })
              notify('Status atualizado.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function cancelTransaction(transaction) {
       const result = await Swal.fire({
              title: 'Cancelar transação?',
              text: transaction.description,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Cancelar transação',
              cancelButtonText: 'Voltar',
              background: '#171b26',
              color: '#fff'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/finance/transactions/${transaction.id}/cancel`)
              notify('Transação cancelada.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function viewTransaction(transaction) {
       try {
              const response = await api.get(`/finance/transactions/${transaction.id}`)
              const item = response.data.data

              await Swal.fire({
                     title: 'Detalhes da transação',
                     background: '#171b26',
                     color: '#fff',
                     confirmButtonText: 'Fechar',
                     html: `
        <div class="finance-detail">
          <p><strong>Descrição:</strong> ${item.description}</p>
          <p><strong>Tipo:</strong> ${formatType(item.type)}</p>
          <p><strong>Valor:</strong> ${money(item.amount)}</p>
          <p><strong>Categoria:</strong> ${item.category || '—'}</p>
          <p><strong>Conta:</strong> ${item.account?.name || '—'}</p>
          <p><strong>Status:</strong> ${formatStatus(item.status)}</p>
          <p><strong>Vencimento:</strong> ${date(item.dueDate)}</p>
          <p><strong>Pagamento:</strong> ${dateTime(item.paidAt)}</p>
          <p><strong>Cadastro:</strong> ${dateTime(item.createdAt)}</p>
        </div>
      `
              })
       } catch (error) {
              showError(error)
       }
}

// ==========================================
// CONTAS A PAGAR
// ==========================================

async function payableForm() {
       const result = await Swal.fire({
              title: 'Nova conta a pagar',
              background: '#171b26',
              color: '#fff',
              html: `
      <input id="payable-description" class="swal2-input" placeholder="Descrição">
      <input id="payable-supplier" class="swal2-input" placeholder="Fornecedor (opcional)">
      <input id="payable-amount" type="number" min="0.01" step="0.01"
        class="swal2-input" placeholder="Valor total (R$)">
      <label style="display:block;text-align:left;margin:12px 18px 4px">Vencimento</label>
      <input id="payable-due" type="date" class="swal2-input">
    `,
              showCancelButton: true,
              confirmButtonText: 'Cadastrar conta',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const description = document.getElementById('payable-description').value.trim()
                     const amount = Number(document.getElementById('payable-amount').value)
                     const dueDate = document.getElementById('payable-due').value

                     if (description.length < 2 || !Number.isFinite(amount) || amount <= 0) {
                            Swal.showValidationMessage('Preencha a descrição e informe um valor válido.')
                            return false
                     }

                     return {
                            description,
                            supplierName: document.getElementById('payable-supplier').value.trim() || null,
                            totalAmount: amount,
                            dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              await api.post('/finance/payables', result.value)
              notify('Conta a pagar cadastrada.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function payPayable(payable) {
       const remaining = Number(payable.totalAmount) - Number(payable.paidAmount)

       const accountOptions = activeAccounts.value
              .map(account => `<option value="${account.id}">${account.name}</option>`)
              .join('')

       const result = await Swal.fire({
              title: 'Registrar pagamento',
              background: '#171b26',
              color: '#fff',
              html: `
      <p style="margin-bottom:12px">Saldo pendente: <strong>${money(remaining)}</strong></p>
      <input id="payment-amount" type="number" min="0.01" max="${remaining}"
        step="0.01" class="swal2-input" value="${remaining}">
      <select id="payment-method" class="swal2-select">
        <option value="PIX">Pix</option>
        <option value="CASH">Dinheiro</option>
        <option value="CREDIT_CARD">Cartão de crédito</option>
        <option value="DEBIT_CARD">Cartão de débito</option>
        <option value="OTHER">Outro</option>
      </select>
      <select id="payment-account" class="swal2-select">
        <option value="">Sem conta vinculada</option>
        ${accountOptions}
      </select>
      <textarea id="payment-notes" class="swal2-textarea"
        placeholder="Observações (opcional)"></textarea>
    `,
              showCancelButton: true,
              confirmButtonText: 'Registrar pagamento',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const amount = Number(document.getElementById('payment-amount').value)

                     if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
                            Swal.showValidationMessage('Informe um valor válido dentro do saldo pendente.')
                            return false
                     }

                     return {
                            amount,
                            paymentMethod: document.getElementById('payment-method').value,
                            accountId: document.getElementById('payment-account').value || null,
                            notes: document.getElementById('payment-notes').value.trim() || null
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              await api.post(`/finance/payables/${payable.id}/payments`, result.value)
              notify('Pagamento registrado.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function viewPayable(payable) {
       try {
              const response = await api.get(`/finance/payables/${payable.id}`)
              const item = response.data.data

              const payments = (item.payments || []).map(payment => `
      <div class="finance-payment">
        <strong>${money(payment.amount)}</strong>
        <span>${dateTime(payment.paidAt)}</span>
        <small>${formatType(payment.paymentMethod)} · ${payment.user?.name || 'Usuário'}</small>
      </div>
    `).join('') || '<p>Nenhum pagamento registrado.</p>'

              await Swal.fire({
                     title: 'Detalhes da conta',
                     background: '#171b26',
                     color: '#fff',
                     confirmButtonText: 'Fechar',
                     html: `
        <div class="finance-detail">
          <p><strong>Descrição:</strong> ${item.description}</p>
          <p><strong>Fornecedor:</strong> ${item.supplierName || '—'}</p>
          <p><strong>Valor total:</strong> ${money(item.totalAmount)}</p>
          <p><strong>Pago:</strong> ${money(item.paidAmount)}</p>
          <p><strong>Pendente:</strong> ${money(Number(item.totalAmount) - Number(item.paidAmount))}</p>
          <p><strong>Vencimento:</strong> ${date(item.dueDate)}</p>
          <p><strong>Status:</strong> ${formatStatus(item.status)}</p>
          <hr>
          <h4>Histórico de pagamentos</h4>
          ${payments}
        </div>
      `
              })
       } catch (error) {
              showError(error)
       }
}

async function cancelPayable(payable) {
       const result = await Swal.fire({
              title: 'Cancelar conta a pagar?',
              text: 'Só é possível cancelar contas que ainda não receberam pagamentos.',
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Cancelar conta',
              cancelButtonText: 'Voltar',
              background: '#171b26',
              color: '#fff'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/finance/payables/${payable.id}/cancel`)
              notify('Conta cancelada.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

// ==========================================
// CARTÕES
// ==========================================

async function cardForm(card = null) {
       const result = await Swal.fire({
              title: card ? 'Editar cartão' : 'Novo cartão',
              background: '#171b26',
              color: '#fff',
              html: `
      <input id="card-name" class="swal2-input" placeholder="Nome do cartão"
        value="${card?.name || ''}">
      <select id="card-type" class="swal2-select">
        <option value="CREDIT" ${card?.type === 'CREDIT' ? 'selected' : ''}>Crédito</option>
        <option value="DEBIT" ${card?.type === 'DEBIT' ? 'selected' : ''}>Débito</option>
      </select>
      <input id="card-holder" class="swal2-input" placeholder="Titular"
        value="${card?.holderName || ''}">
      <input id="card-last-four" class="swal2-input" maxlength="4"
        placeholder="Últimos 4 dígitos" value="${card?.lastFourDigits || ''}">
      <input id="card-closing" type="number" min="1" max="31"
        class="swal2-input" placeholder="Dia de fechamento"
        value="${card?.closingDay || ''}">
      <input id="card-due" type="number" min="1" max="31"
        class="swal2-input" placeholder="Dia de vencimento"
        value="${card?.dueDay || ''}">
    `,
              showCancelButton: true,
              confirmButtonText: card ? 'Salvar alterações' : 'Cadastrar cartão',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const name = document.getElementById('card-name').value.trim()
                     const type = document.getElementById('card-type').value
                     const lastFourDigits = document.getElementById('card-last-four').value.trim()
                     const closingDay = document.getElementById('card-closing').value
                     const dueDay = document.getElementById('card-due').value

                     if (name.length < 2) {
                            Swal.showValidationMessage('Informe o nome do cartão.')
                            return false
                     }

                     if (lastFourDigits && !/^\d{4}$/.test(lastFourDigits)) {
                            Swal.showValidationMessage('Os últimos dígitos devem conter 4 números.')
                            return false
                     }

                     if (type === 'CREDIT' && (!closingDay || !dueDay)) {
                            Swal.showValidationMessage('Cartões de crédito precisam de fechamento e vencimento.')
                            return false
                     }

                     return {
                            name,
                            type,
                            holderName: document.getElementById('card-holder').value.trim() || null,
                            lastFourDigits: lastFourDigits || null,
                            closingDay: type === 'CREDIT' ? Number(closingDay) : null,
                            dueDay: type === 'CREDIT' ? Number(dueDay) : null
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              if (card) {
                     await api.put(`/finance/cards/${card.id}`, result.value)
                     notify('Cartão atualizado.')
              } else {
                     await api.post('/finance/cards', result.value)
                     notify('Cartão cadastrado.')
              }

              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function deactivateCard(card) {
       const result = await Swal.fire({
              title: 'Desativar cartão?',
              text: card.name,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Desativar',
              cancelButtonText: 'Cancelar',
              background: '#171b26',
              color: '#fff'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/finance/cards/${card.id}/deactivate`)
              notify('Cartão desativado.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function cardPurchaseForm() {
       const availableCards = cards.value.filter(card =>
              card.isActive && card.type === 'CREDIT'
       )

       if (!availableCards.length) {
              return Swal.fire({
                     icon: 'info',
                     title: 'Nenhum cartão de crédito disponível',
                     text: 'Cadastre um cartão de crédito ativo antes de registrar compras parceladas.',
                     background: '#171b26',
                     color: '#fff'
              })
       }

       const options = availableCards
              .map(card => `<option value="${card.id}">${card.name}</option>`)
              .join('')

       const result = await Swal.fire({
              title: 'Registrar compra no cartão',
              background: '#171b26',
              color: '#fff',
              html: `
      <select id="purchase-card" class="swal2-select">${options}</select>
      <input id="purchase-description" class="swal2-input" placeholder="Descrição da compra">
      <input id="purchase-amount" type="number" min="0.01" step="0.01"
        class="swal2-input" placeholder="Valor total (R$)">
      <input id="purchase-installments" type="number" min="1" max="48"
        class="swal2-input" value="1" placeholder="Quantidade de parcelas">
      <label style="display:block;text-align:left;margin:12px 18px 4px">Data da compra</label>
      <input id="purchase-date" type="date" class="swal2-input"
        value="${new Date().toISOString().slice(0, 10)}">
    `,
              showCancelButton: true,
              confirmButtonText: 'Registrar compra',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const description = document.getElementById('purchase-description').value.trim()
                     const totalAmount = Number(document.getElementById('purchase-amount').value)
                     const installments = Number(document.getElementById('purchase-installments').value)
                     const purchaseDate = document.getElementById('purchase-date').value

                     if (description.length < 2 || !Number.isFinite(totalAmount) || totalAmount <= 0) {
                            Swal.showValidationMessage('Informe uma descrição e um valor válido.')
                            return false
                     }

                     if (!Number.isInteger(installments) || installments < 1 || installments > 48) {
                            Swal.showValidationMessage('Informe de 1 a 48 parcelas.')
                            return false
                     }

                     return {
                            cardId: document.getElementById('purchase-card').value,
                            description,
                            totalAmount,
                            installments,
                            purchaseDate: purchaseDate
                                   ? new Date(`${purchaseDate}T12:00:00`).toISOString()
                                   : undefined
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              await api.post('/finance/card-purchases', result.value)
              notify('Compra registrada e parcelas geradas.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function payInstallment(installment) {
       const remaining = Number(installment.amount) - Number(installment.paidAmount)

       const accountOptions = activeAccounts.value
              .map(account => `<option value="${account.id}">${account.name}</option>`)
              .join('')

       const result = await Swal.fire({
              title: `Pagar parcela ${installment.number}`,
              background: '#171b26',
              color: '#fff',
              html: `
      <p>Saldo da parcela: <strong>${money(remaining)}</strong></p>
      <input id="installment-amount" type="number" min="0.01"
        max="${remaining}" step="0.01" class="swal2-input"
        value="${remaining}">
      <select id="installment-account" class="swal2-select">
        <option value="">Sem conta vinculada</option>
        ${accountOptions}
      </select>
    `,
              showCancelButton: true,
              confirmButtonText: 'Registrar pagamento',
              cancelButtonText: 'Cancelar',
              preConfirm: () => {
                     const amount = Number(document.getElementById('installment-amount').value)

                     if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
                            Swal.showValidationMessage('Informe um valor válido para a parcela.')
                            return false
                     }

                     return {
                            amount,
                            accountId: document.getElementById('installment-account').value || null
                     }
              }
       })

       if (!result.isConfirmed) return

       try {
              await api.post(
                     `/finance/installments/${installment.id}/payments`,
                     result.value
              )
              notify('Pagamento da parcela registrado.')
              await loadAll()
       } catch (error) {
              showError(error)
       }
}

async function viewCardPurchase(purchase) {
       const installments = purchase.installmentsData || []

       const installmentRows = installments.map(installment => {
              const remaining = Number(installment.amount) - Number(installment.paidAmount)
              const paid = remaining <= 0

              return `
      <div class="finance-installment">
        <div>
          <strong>Parcela ${installment.number}</strong>
          <small>Vencimento: ${date(installment.dueDate)}</small>
        </div>
        <div>
          <strong>${money(installment.amount)}</strong>
          <small>${paid ? 'Paga' : `Pendente: ${money(remaining)}`}</small>
        </div>
      </div>
      ${!paid ? `<button class="installment-pay" data-id="${installment.id}">Registrar pagamento</button>` : ''}
    `
       }).join('')

       await Swal.fire({
              title: purchase.description,
              background: '#171b26',
              color: '#fff',
              width: 650,
              confirmButtonText: 'Fechar',
              html: `
      <div class="finance-detail">
        <p><strong>Cartão:</strong> ${purchase.card?.name || '—'}</p>
        <p><strong>Valor:</strong> ${money(purchase.totalAmount)}</p>
        <p><strong>Data:</strong> ${date(purchase.purchaseDate)}</p>
        <p><strong>Parcelas:</strong> ${purchase.installments}</p>
        <hr>
        <h4>Parcelas</h4>
        ${installmentRows}
      </div>
    `,
              didOpen: () => {
                     document.querySelectorAll('.installment-pay').forEach(button => {
                            button.addEventListener('click', async () => {
                                   const installment = installments.find(item => item.id === button.dataset.id)
                                   Swal.close()
                                   if (installment) await payInstallment(installment)
                            })
                     })
              }
       })
}

onMounted(loadAll)
</script>

<template>
       <div class="finance-page">
              <header class="page-header">
                     <div>
                            <span class="page-eyebrow">GESTÃO FINANCEIRA</span>
                            <h1>Financeiro</h1>
                            <p>Controle entradas, saídas, pagamentos e cartões da sua empresa.</p>
                     </div>

                     <button class="refresh-button" :disabled="loading" @click="loadAll">
                            <RefreshCw :size="17" :class="{ spinning: loading }" />
                            Atualizar
                     </button>
              </header>

              <nav class="finance-tabs">
                     <button v-for="tab in tabs" :key="tab.id" :class="{ active: activeTab === tab.id }"
                            @click="activeTab = tab.id">
                            <component :is="tab.icon" :size="17" />
                            {{ tab.label }}
                     </button>
              </nav>

              <!-- VISÃO GERAL -->
              <section v-if="activeTab === 'overview'" class="finance-content">
                     <div class="section-heading">
                            <div>
                                   <h2>Resumo financeiro</h2>
                                   <p>Resumo das transações e obrigações cadastradas.</p>
                            </div>
                     </div>

                     <div class="summary-grid">
                            <article class="summary-card">
                                   <div class="summary-icon green">
                                          <TrendingUp />
                                   </div>
                                   <span>Entradas pagas</span>
                                   <strong>{{ money(totalIncome) }}</strong>
                                   <small>Transações de entrada</small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-icon red">
                                          <TrendingDown />
                                   </div>
                                   <span>Saídas pagas</span>
                                   <strong>{{ money(totalExpense) }}</strong>
                                   <small>Transações de saída</small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-icon blue">
                                          <Clock />
                                   </div>
                                   <span>Entradas pendentes</span>
                                   <strong>{{ money(pendingIncome) }}</strong>
                                   <small>A receber</small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-icon orange">
                                          <Receipt />
                                   </div>
                                   <span>Saídas pendentes</span>
                                   <strong>{{ money(pendingExpense + payablePending) }}</strong>
                                   <small>Transações e contas a pagar</small>
                            </article>
                     </div>

                     <div class="overview-grid">
                            <article class="panel">
                                   <div class="panel-heading">
                                          <div>
                                                 <h3>Contas financeiras</h3>
                                                 <p>Contas utilizadas para organizar movimentações.</p>
                                          </div>
                                          <button class="primary-button small" @click="accountForm">
                                                 <Plus :size="16" /> Nova conta
                                          </button>
                                   </div>

                                   <div v-if="accounts.length" class="account-list">
                                          <div v-for="account in accounts" :key="account.id" class="account-row">
                                                 <div class="account-symbol">
                                                        <Landmark :size="19" />
                                                 </div>
                                                 <div class="account-info">
                                                        <strong>{{ account.name }}</strong>
                                                        <small>{{ account.description || 'Sem descrição' }}</small>
                                                 </div>
                                                 <span
                                                        :class="['status-badge', account.isActive ? 'success' : 'muted']">
                                                        {{ account.isActive ? 'Ativa' : 'Inativa' }}
                                                 </span>
                                                 <button class="icon-button" title="Editar"
                                                        @click="accountForm(account)">
                                                        <Pencil :size="16" />
                                                 </button>
                                                 <button v-if="account.isActive" class="icon-button danger"
                                                        title="Desativar" @click="deactivateAccount(account)">
                                                        <Ban :size="16" />
                                                 </button>
                                          </div>
                                   </div>

                                   <div v-else class="empty-state">
                                          <Landmark :size="28" />
                                          <strong>Nenhuma conta cadastrada</strong>
                                          <span>Cadastre uma conta financeira para começar.</span>
                                   </div>
                            </article>

                            <article class="panel attention-panel">
                                   <div class="panel-heading">
                                          <div>
                                                 <h3>Atenção financeira</h3>
                                                 <p>Obrigações que precisam de acompanhamento.</p>
                                          </div>
                                          <Receipt :size="20" />
                                   </div>

                                   <div class="attention-item">
                                          <div class="attention-icon orange">
                                                 <Clock />
                                          </div>
                                          <div>
                                                 <strong>{{ overduePayables }} contas atrasadas</strong>
                                                 <small>Contas a pagar vencidas.</small>
                                          </div>
                                   </div>

                                   <div class="attention-item">
                                          <div class="attention-icon blue">
                                                 <CircleDollarSign />
                                          </div>
                                          <div>
                                                 <strong>{{ money(payablePending) }}</strong>
                                                 <small>Saldo total pendente em contas a pagar.</small>
                                          </div>
                                   </div>

                                   <button class="text-action" @click="activeTab = 'payables'">
                                          Ver contas a pagar
                                          <ChevronRight :size="16" />
                                   </button>
                            </article>
                     </div>

                     <article class="panel">
                            <div class="panel-heading">
                                   <div>
                                          <h3>Transações recentes</h3>
                                          <p>Últimas movimentações financeiras registradas.</p>
                                   </div>
                                   <button class="text-action" @click="activeTab = 'transactions'">
                                          Ver todas
                                          <ChevronRight :size="16" />
                                   </button>
                            </div>

                            <div v-if="transactions.length" class="table-wrapper">
                                   <table>
                                          <thead>
                                                 <tr>
                                                        <th>Descrição</th>
                                                        <th>Categoria</th>
                                                        <th>Tipo</th>
                                                        <th>Data</th>
                                                        <th>Valor</th>
                                                        <th>Status</th>
                                                 </tr>
                                          </thead>
                                          <tbody>
                                                 <tr v-for="item in transactions.slice(0, 6)" :key="item.id">
                                                        <td class="main-cell">{{ item.description }}</td>
                                                        <td>{{ item.category || '—' }}</td>
                                                        <td>{{ formatType(item.type) }}</td>
                                                        <td>{{ date(item.createdAt) }}</td>
                                                        <td
                                                               :class="item.type === 'INCOME' ? 'positive-value' : 'negative-value'">
                                                               {{ money(item.amount) }}
                                                        </td>
                                                        <td><span :class="['status-badge', statusClass(item.status)]">{{
                                                                      formatStatus(item.status) }}</span></td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <div v-else class="empty-state">
                                   <ArrowLeftRight :size="28" />
                                   <strong>Nenhuma transação registrada</strong>
                                   <span>As transações aparecerão aqui.</span>
                            </div>
                     </article>
              </section>

              <!-- TRANSAÇÕES -->
              <section v-else-if="activeTab === 'transactions'" class="finance-content">
                     <div class="section-heading">
                            <div>
                                   <h2>Transações</h2>
                                   <p>Registre e acompanhe entradas e saídas financeiras.</p>
                            </div>
                            <button class="primary-button" @click="transactionForm">
                                   <Plus :size="17" /> Nova transação
                            </button>
                     </div>

                     <div class="filter-panel">
                            <select v-model="filters.type">
                                   <option value="">Todos os tipos</option>
                                   <option value="INCOME">Entradas</option>
                                   <option value="EXPENSE">Saídas</option>
                            </select>

                            <select v-model="filters.status">
                                   <option value="">Todos os status</option>
                                   <option value="PENDING">Pendente</option>
                                   <option value="PAID">Pago</option>
                                   <option value="CANCELLED">Cancelado</option>
                            </select>

                            <input v-model="filters.category" placeholder="Categoria">

                            <input v-model="filters.startDate" type="date" title="Data inicial">
                            <input v-model="filters.endDate" type="date" title="Data final">

                            <button class="primary-button small" @click="loadTransactions">
                                   <Search :size="16" /> Filtrar
                            </button>

                            <button class="secondary-button small"
                                   @click="filters.type = ''; filters.status = ''; filters.category = ''; filters.startDate = ''; filters.endDate = ''; loadTransactions()">
                                   Limpar
                            </button>
                     </div>

                     <article class="panel">
                            <div class="panel-heading">
                                   <div>
                                          <h3>Histórico de transações</h3>
                                          <p>{{ filteredTransactions.length }} registro(s) encontrado(s).</p>
                                   </div>
                            </div>

                            <div v-if="filteredTransactions.length" class="table-wrapper">
                                   <table>
                                          <thead>
                                                 <tr>
                                                        <th>Descrição</th>
                                                        <th>Categoria</th>
                                                        <th>Conta</th>
                                                        <th>Tipo</th>
                                                        <th>Valor</th>
                                                        <th>Vencimento</th>
                                                        <th>Status</th>
                                                        <th>Ações</th>
                                                 </tr>
                                          </thead>
                                          <tbody>
                                                 <tr v-for="item in filteredTransactions" :key="item.id">
                                                        <td class="main-cell">{{ item.description }}</td>
                                                        <td>{{ item.category || '—' }}</td>
                                                        <td>{{ item.account?.name || '—' }}</td>
                                                        <td>
                                                               <span
                                                                      :class="['type-label', item.type === 'INCOME' ? 'income' : 'expense']">
                                                                      {{ formatType(item.type) }}
                                                               </span>
                                                        </td>
                                                        <td
                                                               :class="item.type === 'INCOME' ? 'positive-value' : 'negative-value'">
                                                               {{ money(item.amount) }}
                                                        </td>
                                                        <td>{{ date(item.dueDate) }}</td>
                                                        <td><span :class="['status-badge', statusClass(item.status)]">{{
                                                                      formatStatus(item.status) }}</span></td>
                                                        <td>
                                                               <div class="action-group">
                                                                      <button class="icon-button" title="Detalhes"
                                                                             @click="viewTransaction(item)">
                                                                             <Eye :size="16" />
                                                                      </button>
                                                                      <button v-if="item.status === 'PENDING'"
                                                                             class="icon-button success"
                                                                             title="Marcar como pago"
                                                                             @click="changeTransactionStatus(item, 'PAID')">
                                                                             <CheckCircle :size="16" />
                                                                      </button>
                                                                      <button v-if="item.status === 'PAID'"
                                                                             class="icon-button warning"
                                                                             title="Voltar para pendente"
                                                                             @click="changeTransactionStatus(item, 'PENDING')">
                                                                             <Clock :size="16" />
                                                                      </button>
                                                                      <button v-if="item.status !== 'CANCELLED'"
                                                                             class="icon-button danger" title="Cancelar"
                                                                             @click="cancelTransaction(item)">
                                                                             <XCircle :size="16" />
                                                                      </button>
                                                               </div>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <div v-else class="empty-state">
                                   <ArrowLeftRight :size="28" />
                                   <strong>Nenhuma transação encontrada</strong>
                                   <span>Experimente alterar os filtros ou cadastrar uma transação.</span>
                            </div>
                     </article>
              </section>

              <!-- CONTAS A PAGAR -->
              <section v-else-if="activeTab === 'payables'" class="finance-content">
                     <div class="section-heading">
                            <div>
                                   <h2>Contas a pagar</h2>
                                   <p>Gerencie fornecedores, vencimentos e pagamentos parciais.</p>
                            </div>
                            <button class="primary-button" @click="payableForm">
                                   <Plus :size="17" /> Nova conta
                            </button>
                     </div>

                     <div class="summary-grid compact-grid">
                            <article class="summary-card">
                                   <div class="summary-icon orange">
                                          <Receipt />
                                   </div>
                                   <span>Saldo pendente</span>
                                   <strong>{{ money(payablePending) }}</strong>
                            </article>
                            <article class="summary-card">
                                   <div class="summary-icon red">
                                          <Clock />
                                   </div>
                                   <span>Contas atrasadas</span>
                                   <strong>{{ overduePayables }}</strong>
                            </article>
                            <article class="summary-card">
                                   <div class="summary-icon green">
                                          <CheckCircle />
                                   </div>
                                   <span>Contas cadastradas</span>
                                   <strong>{{ payables.length }}</strong>
                            </article>
                     </div>

                     <div class="filter-panel">
                            <input v-model="filters.payableSearch" placeholder="Buscar descrição ou fornecedor"
                                   @keyup.enter="loadPayables">
                            <select v-model="filters.payableStatus">
                                   <option value="">Todos os status</option>
                                   <option value="PENDING">Pendente</option>
                                   <option value="PARTIALLY_PAID">Parcialmente pago</option>
                                   <option value="PAID">Pago</option>
                                   <option value="OVERDUE">Atrasado</option>
                                   <option value="CANCELLED">Cancelado</option>
                            </select>
                            <button class="primary-button small" @click="loadPayables">
                                   <Search :size="16" /> Filtrar
                            </button>
                            <button class="secondary-button small"
                                   @click="filters.payableSearch = ''; filters.payableStatus = ''; loadPayables()">
                                   Limpar
                            </button>
                     </div>

                     <article class="panel">
                            <div class="panel-heading">
                                   <div>
                                          <h3>Contas cadastradas</h3>
                                          <p>{{ filteredPayables.length }} conta(s) encontrada(s).</p>
                                   </div>
                            </div>

                            <div v-if="filteredPayables.length" class="table-wrapper">
                                   <table>
                                          <thead>
                                                 <tr>
                                                        <th>Descrição</th>
                                                        <th>Fornecedor</th>
                                                        <th>Vencimento</th>
                                                        <th>Valor total</th>
                                                        <th>Pago</th>
                                                        <th>Saldo</th>
                                                        <th>Status</th>
                                                        <th>Ações</th>
                                                 </tr>
                                          </thead>
                                          <tbody>
                                                 <tr v-for="item in filteredPayables" :key="item.id">
                                                        <td class="main-cell">{{ item.description }}</td>
                                                        <td>{{ item.supplierName || '—' }}</td>
                                                        <td>{{ date(item.dueDate) }}</td>
                                                        <td>{{ money(item.totalAmount) }}</td>
                                                        <td class="positive-value">{{ money(item.paidAmount) }}</td>
                                                        <td class="negative-value">
                                                               {{ money(Number(item.totalAmount) -
                                                               Number(item.paidAmount)) }}
                                                        </td>
                                                        <td><span :class="['status-badge', statusClass(item.status)]">{{
                                                                      formatStatus(item.status) }}</span></td>
                                                        <td>
                                                               <div class="action-group">
                                                                      <button class="icon-button" title="Detalhes"
                                                                             @click="viewPayable(item)">
                                                                             <Eye :size="16" />
                                                                      </button>
                                                                      <button v-if="!['PAID', 'CANCELLED'].includes(item.status)"
                                                                             class="icon-button success"
                                                                             title="Registrar pagamento"
                                                                             @click="payPayable(item)">
                                                                             <CircleDollarSign :size="16" />
                                                                      </button>
                                                                      <button v-if="!['PAID', 'CANCELLED'].includes(item.status) && Number(item.paidAmount) === 0"
                                                                             class="icon-button danger"
                                                                             title="Cancelar conta"
                                                                             @click="cancelPayable(item)">
                                                                             <Ban :size="16" />
                                                                      </button>
                                                               </div>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <div v-else class="empty-state">
                                   <Receipt :size="28" />
                                   <strong>Nenhuma conta encontrada</strong>
                                   <span>Cadastre uma conta para acompanhar seus pagamentos.</span>
                            </div>
                     </article>
              </section>

              <!-- CARTÕES -->
              <section v-else-if="activeTab === 'cards'" class="finance-content">
                     <div class="section-heading">
                            <div>
                                   <h2>Cartões e parcelamentos</h2>
                                   <p>Gerencie cartões e acompanhe compras parceladas.</p>
                            </div>
                            <div class="heading-actions">
                                   <button class="secondary-button" @click="cardPurchaseForm">
                                          <Plus :size="17" /> Compra parcelada
                                   </button>
                                   <button class="primary-button" @click="cardForm">
                                          <Plus :size="17" /> Novo cartão
                                   </button>
                            </div>
                     </div>

                     <div class="card-grid">
                            <article v-for="card in cards" :key="card.id" class="bank-card">
                                   <div class="bank-card-top">
                                          <CreditCard :size="24" />
                                          <span :class="['status-badge', card.isActive ? 'success' : 'muted']">
                                                 {{ card.isActive ? 'Ativo' : 'Inativo' }}
                                          </span>
                                   </div>
                                   <strong class="bank-card-name">{{ card.name }}</strong>
                                   <span class="bank-card-number">
                                          {{ card.lastFourDigits ? `•••• ${card.lastFourDigits}` : 'Sem número informado' }}
                                   </span>
                                   <div class="bank-card-footer">
                                          <span>{{ formatType(card.type) }}</span>
                                          <span v-if="card.type === 'CREDIT'">
                                                 Fecha dia {{ card.closingDay }} · Vence dia {{ card.dueDay }}
                                          </span>
                                   </div>
                                   <div class="bank-card-actions">
                                          <button class="icon-button" title="Editar" @click="cardForm(card)">
                                                 <Pencil :size="16" />
                                          </button>
                                          <button v-if="card.isActive" class="icon-button danger" title="Desativar"
                                                 @click="deactivateCard(card)">
                                                 <Ban :size="16" />
                                          </button>
                                   </div>
                            </article>

                            <div v-if="!cards.length" class="empty-state">
                                   <CreditCard :size="28" />
                                   <strong>Nenhum cartão cadastrado</strong>
                                   <span>Cadastre cartões para controlar compras e parcelas.</span>
                            </div>
                     </div>

                     <article class="panel">
                            <div class="panel-heading">
                                   <div>
                                          <h3>Compras parceladas</h3>
                                          <p>Compras registradas nos cartões de crédito.</p>
                                   </div>
                            </div>

                            <div v-if="cardPurchases.length" class="purchase-list">
                                   <button v-for="purchase in cardPurchases" :key="purchase.id" class="purchase-row"
                                          @click="viewCardPurchase(purchase)">
                                          <div class="purchase-icon">
                                                 <CreditCard :size="20" />
                                          </div>
                                          <div class="purchase-info">
                                                 <strong>{{ purchase.description }}</strong>
                                                 <small>{{ purchase.card?.name }} · {{ date(purchase.purchaseDate)
                                                        }}</small>
                                          </div>
                                          <div class="purchase-value">
                                                 <strong>{{ money(purchase.totalAmount) }}</strong>
                                                 <small>{{ purchase.installments }} parcela(s)</small>
                                          </div>
                                          <ChevronRight :size="18" />
                                   </button>
                            </div>

                            <div v-else class="empty-state">
                                   <Receipt :size="28" />
                                   <strong>Nenhuma compra parcelada</strong>
                                   <span>Registre uma compra para gerar e acompanhar as parcelas.</span>
                            </div>
                     </article>
              </section>
       </div>
</template>

<style scoped>
.finance-page {
       display: flex;
       flex-direction: column;
       gap: 24px;
       color: var(--text-primary, #f1f3f9);
}

.page-header,
.section-heading,
.panel-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 16px;
}

.page-header h1 {
       margin: 5px 0;
       font-size: 29px;
       font-weight: 750;
}

.page-header p,
.section-heading p,
.panel-heading p {
       margin: 5px 0 0;
       color: var(--text-secondary, #929bad);
       font-size: 13px;
}

.page-eyebrow {
       color: var(--primary, #5797ff);
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.6px;
}

.finance-tabs {
       display: flex;
       gap: 8px;
       padding: 6px;
       overflow-x: auto;
       border: 1px solid var(--border-color, #293143);
       background: var(--card-bg, #171d2a);
       border-radius: 12px;
}

.finance-tabs button {
       display: flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       padding: 11px 16px;
       border: 0;
       border-radius: 8px;
       background: transparent;
       color: var(--text-secondary, #9ba5b8);
       font-size: 13px;
       font-weight: 600;
       white-space: nowrap;
       cursor: pointer;
       transition: .2s;
}

.finance-tabs button:hover {
       color: var(--text-primary, #fff);
       background: rgba(255, 255, 255, .04);
}

.finance-tabs button.active {
       background: var(--primary, #347cf6);
       color: #fff;
}

.finance-content {
       display: flex;
       flex-direction: column;
       gap: 20px;
       min-width: 0;
}

.section-heading h2 {
       margin: 0;
       font-size: 21px;
}

.summary-grid {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 15px;
}

.compact-grid {
       grid-template-columns: repeat(3, minmax(0, 1fr));
}

.summary-card,
.panel {
       border: 1px solid var(--border-color, #293143);
       border-radius: 13px;
       background: var(--card-bg, #171d2a);
}

.summary-card {
       display: flex;
       flex-direction: column;
       align-items: flex-start;
       gap: 9px;
       padding: 19px;
}

.summary-card>span {
       color: var(--text-secondary, #9ba5b8);
       font-size: 12px;
}

.summary-card>strong {
       font-size: 23px;
       font-weight: 750;
       letter-spacing: -.5px;
}

.summary-card>small {
       color: var(--text-secondary, #929bad);
       font-size: 11px;
}

.summary-icon,
.account-symbol,
.attention-icon,
.purchase-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       border-radius: 10px;
}

.summary-icon {
       width: 39px;
       height: 39px;
}

.summary-icon svg {
       width: 19px;
       height: 19px;
}

.green {
       color: #4bd39a;
       background: rgba(75, 211, 154, .12);
}

.red {
       color: #ff737b;
       background: rgba(255, 115, 123, .12);
}

.blue {
       color: #64a5ff;
       background: rgba(100, 165, 255, .12);
}

.orange {
       color: #f6b65f;
       background: rgba(246, 182, 95, .12);
}

.overview-grid {
       display: grid;
       grid-template-columns: 1.5fr 1fr;
       gap: 16px;
}

.panel {
       padding: 20px;
       min-width: 0;
}

.panel-heading {
       margin-bottom: 18px;
}

.panel-heading h3 {
       margin: 0;
       font-size: 15px;
}

.panel-heading p {
       font-size: 12px;
}

.account-list {
       display: flex;
       flex-direction: column;
}

.account-row {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 12px 0;
       border-bottom: 1px solid var(--border-color, #293143);
}

.account-row:last-child {
       border-bottom: 0;
}

.account-symbol,
.purchase-icon {
       width: 38px;
       height: 38px;
       flex-shrink: 0;
       color: #75aaff;
       background: rgba(75, 135, 255, .12);
}

.account-info,
.purchase-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.account-info strong,
.purchase-info strong {
       font-size: 13px;
}

.account-info small,
.purchase-info small {
       color: var(--text-secondary, #929bad);
       font-size: 11px;
}

.attention-panel {
       display: flex;
       flex-direction: column;
}

.attention-item {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 13px 0;
       border-bottom: 1px solid var(--border-color, #293143);
}

.attention-icon {
       width: 38px;
       height: 38px;
}

.attention-icon svg {
       width: 18px;
}

.attention-item div:last-child {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.attention-item strong {
       font-size: 13px;
}

.attention-item small {
       color: var(--text-secondary, #929bad);
       font-size: 11px;
}

.primary-button,
.secondary-button,
.refresh-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       min-height: 39px;
       padding: 0 14px;
       border-radius: 8px;
       font-size: 12px;
       font-weight: 650;
       cursor: pointer;
       transition: .2s;
       white-space: nowrap;
}

.primary-button {
       border: 1px solid var(--primary, #347cf6);
       background: var(--primary, #347cf6);
       color: #fff;
}

.primary-button:hover {
       filter: brightness(1.12);
}

.secondary-button,
.refresh-button {
       border: 1px solid var(--border-color, #354055);
       background: transparent;
       color: var(--text-primary, #e9edf6);
}

.secondary-button:hover,
.refresh-button:hover {
       background: rgba(255, 255, 255, .05);
}

.small {
       min-height: 34px;
       padding: 0 11px;
}

.heading-actions {
       display: flex;
       gap: 9px;
}

.text-action {
       display: inline-flex;
       align-items: center;
       gap: 5px;
       align-self: flex-start;
       margin-top: auto;
       padding: 14px 0 0;
       border: 0;
       background: transparent;
       color: var(--primary, #6da3ff);
       font-size: 12px;
       font-weight: 650;
       cursor: pointer;
}

.filter-panel {
       display: flex;
       flex-wrap: wrap;
       align-items: center;
       gap: 10px;
       padding: 14px;
       border: 1px solid var(--border-color, #293143);
       border-radius: 11px;
       background: var(--card-bg, #171d2a);
}

.filter-panel input,
.filter-panel select {
       flex: 1;
       min-width: 120px;
       height: 36px;
       padding: 0 10px;
       border: 1px solid var(--border-color, #354055);
       border-radius: 7px;
       outline: none;
       background: var(--input-bg, #101624);
       color: var(--text-primary, #fff);
       font-size: 12px;
}

.filter-panel input:focus,
.filter-panel select:focus {
       border-color: var(--primary, #347cf6);
}

.table-wrapper {
       width: 100%;
       overflow-x: auto;
}

table {
       width: 100%;
       border-collapse: collapse;
       white-space: nowrap;
       font-size: 12px;
}

th {
       padding: 12px 13px;
       color: var(--text-secondary, #929bad);
       text-align: left;
       font-size: 10px;
       font-weight: 700;
       text-transform: uppercase;
       letter-spacing: .5px;
       border-bottom: 1px solid var(--border-color, #293143);
}

td {
       padding: 14px 13px;
       border-bottom: 1px solid var(--border-color, #293143);
       color: var(--text-secondary, #aab2c2);
}

tbody tr:last-child td {
       border-bottom: 0;
}

.main-cell {
       color: var(--text-primary, #f1f3f9);
       font-weight: 650;
}

.positive-value {
       color: #4bd39a !important;
       font-weight: 700;
}

.negative-value {
       color: #ff858b !important;
       font-weight: 700;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       padding: 5px 8px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 700;
}

.status-badge.success {
       color: #4bd39a;
       background: rgba(75, 211, 154, .12);
}

.status-badge.warning {
       color: #f5bf68;
       background: rgba(245, 191, 104, .12);
}

.status-badge.danger {
       color: #ff858b;
       background: rgba(255, 115, 123, .12);
}

.status-badge.info {
       color: #70adff;
       background: rgba(100, 165, 255, .12);
}

.status-badge.muted {
       color: #9ca6b8;
       background: rgba(156, 166, 184, .12);
}

.type-label {
       font-size: 11px;
       font-weight: 700;
}

.type-label.income {
       color: #4bd39a;
}

.type-label.expense {
       color: #ff858b;
}

.action-group {
       display: flex;
       align-items: center;
       gap: 5px;
}

.icon-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       width: 30px;
       height: 30px;
       border: 1px solid transparent;
       border-radius: 7px;
       background: transparent;
       color: var(--text-secondary, #9ba5b8);
       cursor: pointer;
}

.icon-button:hover {
       border-color: var(--border-color, #354055);
       background: rgba(255, 255, 255, .05);
       color: var(--text-primary, #fff);
}

.icon-button.success {
       color: #4bd39a;
}

.icon-button.danger {
       color: #ff858b;
}

.icon-button.warning {
       color: #f5bf68;
}

.empty-state {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 9px;
       min-height: 170px;
       padding: 25px;
       color: var(--text-secondary, #929bad);
       text-align: center;
}

.empty-state strong {
       color: var(--text-primary, #e9edf6);
       font-size: 13px;
}

.empty-state span {
       font-size: 11px;
}

.empty-state svg {
       opacity: .6;
}

.card-grid {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 15px;
}

.bank-card {
       position: relative;
       display: flex;
       flex-direction: column;
       gap: 17px;
       min-height: 185px;
       padding: 19px;
       overflow: hidden;
       border: 1px solid #34415a;
       border-radius: 14px;
       background: linear-gradient(135deg, #202d46, #121b2b);
}

.bank-card-top,
.bank-card-footer {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 10px;
}

.bank-card-top>svg {
       color: #9abfff;
}

.bank-card-name {
       font-size: 17px;
}

.bank-card-number {
       color: #aab8ce;
       font-size: 13px;
       letter-spacing: 2px;
}

.bank-card-footer {
       margin-top: auto;
       color: #aab8ce;
       font-size: 10px;
}

.bank-card-actions {
       position: absolute;
       top: 59px;
       right: 13px;
       display: flex;
       gap: 3px;
}

.purchase-list {
       display: flex;
       flex-direction: column;
}

.purchase-row {
       display: flex;
       align-items: center;
       gap: 13px;
       width: 100%;
       padding: 13px 4px;
       border: 0;
       border-bottom: 1px solid var(--border-color, #293143);
       background: transparent;
       color: var(--text-primary, #fff);
       text-align: left;
       cursor: pointer;
}

.purchase-row:last-child {
       border-bottom: 0;
}

.purchase-value {
       display: flex;
       flex-direction: column;
       align-items: flex-end;
       gap: 4px;
}

.purchase-value strong {
       font-size: 13px;
}

.purchase-value small {
       color: var(--text-secondary, #929bad);
       font-size: 10px;
}

.spinning {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

@media (max-width: 1100px) {
       .summary-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .card-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 760px) {

       .page-header,
       .section-heading {
              align-items: flex-start;
              flex-direction: column;
       }

       .overview-grid {
              grid-template-columns: 1fr;
       }

       .summary-grid,
       .compact-grid,
       .card-grid {
              grid-template-columns: 1fr;
       }

       .heading-actions {
              width: 100%;
              flex-wrap: wrap;
       }

       .finance-tabs {
              margin-right: -4px;
       }

       .filter-panel>* {
              flex: 1 1 100%;
       }
}
</style>
