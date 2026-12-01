import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/expenses';
const CATEGORIES = ['Food', 'Bills', 'Entertainment', 'Other'];
const EMPTY_FORM = { title: '', amount: '', category: 'Food', date: '' };

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(value || 0);
}

function toDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchExpenses = async () => {
    try {
      setError('');
      const response = await axios.get(API_URL);
      setExpenses(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load expenses. Check that the backend and MongoDB are running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const filtered = useMemo(() => (
    filter === 'All' ? expenses : expenses.filter(item => item.category === filter)
  ), [expenses, filter]);

  const totalAmount = filtered.reduce((sum, item) => sum + Number(item.amount), 0);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice('');
    setError('');

    const amount = Number(form.amount);
    if (!form.title.trim() || form.amount === '' || !Number.isFinite(amount) || amount < 0) {
      setError('Enter a title and a valid amount (zero or greater).');
      return;
    }

    const payload = {
      title: form.title.trim(),
      amount,
      category: form.category,
      date: form.date || new Date().toISOString().split('T')[0]
    };

    try {
      setSaving(true);
      if (editingId) {
        await axios.put(`${API_URL}/${editingId}`, payload);
        setNotice('Expense updated successfully.');
      } else {
        await axios.post(API_URL, payload);
        setNotice('Expense added successfully.');
      }
      resetForm();
      await fetchExpenses();
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save this expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title,
      amount: String(item.amount),
      category: item.category,
      date: toDateInput(item.date)
    });
    setNotice('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      setError('');
      setNotice('');
      await axios.delete(`${API_URL}/${id}`);
      setNotice('Expense deleted successfully.');
      if (editingId === id) resetForm();
      await fetchExpenses();
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to delete this expense.');
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Expense Tracker home">
          <span className="brand-mark">₹</span>
          <span>pocket<span className="brand-light">wise</span></span>
        </a>
        <span className="topbar-note">PERSONAL FINANCE TRACKER</span>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">YOUR MONEY, IN FOCUS</p>
          <h1>Expense &amp; Subscription Tracker</h1>
          <p className="intro-copy">Keep track of everyday spending in one simple place.</p>
        </div>
        <div className="date-chip">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
      </section>

      <section className="summary-card" aria-live="polite">
        <div>
          <p className="summary-label">TOTAL SPENDING <span>· {filter}</span></p>
          <p className="summary-amount">{formatCurrency(totalAmount)}</p>
          <p className="summary-foot">{filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'} displayed</p>
        </div>
        <div className="summary-icon" aria-hidden="true">↗</div>
      </section>

      <div className="content-grid">
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">RECORD A TRANSACTION</p>
              <h2>{editingId ? 'Edit expense' : 'Add an expense'}</h2>
            </div>
            <span className="heading-icon">＋</span>
          </div>

          <form onSubmit={handleSubmit} className="expense-form">
            <label>
              Title
              <input name="title" value={form.title} onChange={handleChange} placeholder="e.g. Groceries, Netflix" required maxLength="100" />
            </label>
            <label>
              Amount (₹)
              <input name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={handleChange} placeholder="0.00" required />
            </label>
            <div className="field-row">
              <label>
                Category
                <select name="category" value={form.category} onChange={handleChange}>
                  {CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label>
                Date
                <input name="date" type="date" value={form.date} onChange={handleChange} />
              </label>
            </div>
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update expense' : 'Add expense'} <span>→</span>
            </button>
            {editingId && <button className="cancel-button" type="button" onClick={resetForm}>Cancel editing</button>}
          </form>
          {error && <p className="message error-message" role="alert">{error}</p>}
          {notice && <p className="message success-message" role="status">{notice}</p>}
        </section>

        <section className="panel transactions-panel">
          <div className="transactions-heading">
            <div>
              <p className="eyebrow">YOUR ACTIVITY</p>
              <h2>Transactions</h2>
            </div>
            <label className="filter-control">
              <span>Category</span>
              <select value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="All">All categories</option>
                {CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
          </div>

          {loading ? (
            <div className="empty-state"><span className="empty-icon">◌</span><p>Loading transactions...</p></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">▤</span>
              <h3>No transactions yet</h3>
              <p>Add your first expense using the form.</p>
            </div>
          ) : (
            <ul className="transaction-list">
              {filtered.map(item => (
                <li className="transaction-item" key={item._id}>
                  <div className={`category-icon category-${item.category.toLowerCase()}`}>
                    {item.category === 'Food' ? '食' : item.category === 'Bills' ? '▤' : item.category === 'Entertainment' ? '♫' : '◈'}
                  </div>
                  <div className="transaction-info">
                    <strong>{item.title}</strong>
                    <span>{item.category} <i>·</i> {new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  </div>
                  <div className="transaction-actions">
                    <strong className="transaction-amount">{formatCurrency(item.amount)}</strong>
                    <div>
                      <button type="button" className="text-action" onClick={() => handleEdit(item)}>Edit</button>
                      <button type="button" className="text-action delete-action" onClick={() => handleDelete(item._id)}>Delete</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="list-footer">Showing {filtered.length} of {expenses.length} transactions</div>
        </section>
      </div>

      <footer className="footer">A clearer view of where your money goes. <span>Made for mindful spending.</span></footer>
    </main>
  );
}
