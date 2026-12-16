import { useEffect, useState } from 'react';
import { apiRequest } from './api';

const CATEGORIES = ['TRAVEL', 'MEALS', 'ACCOMMODATION', 'EQUIPMENT', 'TRAINING', 'OTHER'];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function App() {
  // JWT stays strictly in React state (never localStorage) to mitigate XSS token theft.
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [expenses, setExpenses] = useState([]);
  const [expensesLoading, setExpensesLoading] = useState(false);
  const [expenseError, setExpenseError] = useState('');

  const [newExpense, setNewExpense] = useState({
    title: '',
    amount: '',
    currency: 'INR',
    category: 'MEALS',
    expenseDate: todayIso(),
    description: '',
  });
  const [submittingExpense, setSubmittingExpense] = useState(false);

  const [reviewComments, setReviewComments] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  const fetchExpenses = async (activeToken, activeUser) => {
    setExpensesLoading(true);
    setExpenseError('');
    try {
      const query = activeUser.role === 'MANAGER' ? '?status=PENDING&limit=50' : '?limit=50';
      const res = await apiRequest(`/expenses${query}`, { token: activeToken });
      setExpenses(res.data);
    } catch (err) {
      setExpenseError(err.message);
    } finally {
      setExpensesLoading(false);
    }
  };

  useEffect(() => {
    if (token && user) {
      fetchExpenses(token, user);
    }
  }, [token, user]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);

    try {
      if (authMode === 'register') {
        await apiRequest('/auth/register', {
          method: 'POST',
          body: {
            name: authForm.name,
            email: authForm.email,
            password: authForm.password,
          },
        });
        setAuthMode('login');
        setAuthForm((prev) => ({ ...prev, name: '', password: '' }));
        setAuthNotice('Account created. Sign in with your credentials.');
      } else {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: { email: authForm.email, password: authForm.password },
        });
        setToken(res.data.token);
        setUser(res.data.user);
        setAuthForm({ name: '', email: '', password: '' });
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setExpenses([]);
    setExpenseError('');
    setReviewComments({});
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setExpenseError('');
    setSubmittingExpense(true);

    try {
      await apiRequest('/expenses', {
        method: 'POST',
        token,
        body: {
          title: newExpense.title,
          amount: newExpense.amount,
          currency: newExpense.currency,
          category: newExpense.category,
          expenseDate: newExpense.expenseDate,
          description: newExpense.description,
        },
      });
      setNewExpense({
        title: '',
        amount: '',
        currency: 'INR',
        category: 'MEALS',
        expenseDate: todayIso(),
        description: '',
      });
      await fetchExpenses(token, user);
    } catch (err) {
      setExpenseError(err.message);
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleReview = async (expenseId, decision) => {
    const comment = (reviewComments[expenseId] || '').trim();
    if (decision === 'REJECTED' && !comment) {
      setExpenseError('A rejection comment is required before submitting.');
      return;
    }

    setExpenseError('');
    setReviewingId(expenseId);
    try {
      await apiRequest(`/expenses/${expenseId}/review`, {
        method: 'PATCH',
        token,
        body: { decision, comment },
      });
      setReviewComments((prev) => {
        const next = { ...prev };
        delete next[expenseId];
        return next;
      });
      await fetchExpenses(token, user);
    } catch (err) {
      setExpenseError(err.message);
    } finally {
      setReviewingId(null);
    }
  };

  if (!token || !user) {
    return (
      <div className="container">
        <div className="card auth-card">
          <h2>Expense Ledger</h2>
          <div className="tabs">
            <button
              type="button"
              className={`btn ${authMode === 'login' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
                setAuthNotice('');
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={`btn ${authMode === 'register' ? 'btn-primary' : ''}`}
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
                setAuthNotice('');
              }}
            >
              Register
            </button>
          </div>

          {authError && <div className="alert alert-error">{authError}</div>}
          {authNotice && <div className="alert alert-success">{authNotice}</div>}

          <form onSubmit={handleAuthSubmit}>
            {authMode === 'register' && (
              <div className="field">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  required
                  minLength={2}
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                minLength={authMode === 'register' ? 8 : 1}
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={authLoading}>
              {authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="header">
        <h1 className="header-title">Expense Ledger</h1>
        <div className="header-user">
          <span>{user.name}</span>
          <span className="badge badge-role">{user.role}</span>
          <button type="button" className="btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {expenseError && <div className="alert alert-error">{expenseError}</div>}

      {user.role === 'EMPLOYEE' && (
        <>
          <section className="card">
            <h2>New Expense</h2>
            <form onSubmit={handleCreateExpense} className="form-grid">
              <div className="field">
                <label htmlFor="exp-title">Title</label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  value={newExpense.title}
                  onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="exp-amount">Amount</label>
                <input
                  id="exp-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="exp-currency">Currency</label>
                <select
                  id="exp-currency"
                  value={newExpense.currency}
                  onChange={(e) => setNewExpense({ ...newExpense, currency: e.target.value })}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="exp-category">Category</label>
                <select
                  id="exp-category"
                  value={newExpense.category}
                  onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="exp-date">Expense Date</label>
                <input
                  id="exp-date"
                  type="date"
                  required
                  max={todayIso()}
                  value={newExpense.expenseDate}
                  onChange={(e) => setNewExpense({ ...newExpense, expenseDate: e.target.value })}
                />
              </div>

              <div className="field field-full">
                <label htmlFor="exp-desc">Description</label>
                <textarea
                  id="exp-desc"
                  rows={2}
                  maxLength={500}
                  value={newExpense.description}
                  onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                />
              </div>

              <div className="field-full">
                <button type="submit" className="btn btn-primary" disabled={submittingExpense}>
                  {submittingExpense ? 'Submitting...' : 'Submit Expense'}
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <h2>My Expenses</h2>
            {expensesLoading ? (
              <p className="muted">Loading expenses...</p>
            ) : expenses.length === 0 ? (
              <p className="muted">No expenses submitted yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Review Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td>
                          <strong>{exp.title}</strong>
                          {exp.description && <div className="muted">{exp.description}</div>}
                        </td>
                        <td>{exp.category}</td>
                        <td>
                          {exp.currency} {exp.amount}
                        </td>
                        <td>{String(exp.expenseDate).slice(0, 10)}</td>
                        <td>
                          <span className={`badge badge-${exp.status}`}>{exp.status}</span>
                        </td>
                        <td>{exp.reviewComment || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {user.role === 'MANAGER' && (
        <section className="card">
          <h2>Pending Approval Queue</h2>
          {expensesLoading ? (
            <p className="muted">Loading pending expenses...</p>
          ) : expenses.length === 0 ? (
            <p className="muted">No pending expenses to review.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Submitter</th>
                    <th>Expense</th>
                    <th>Amount</th>
                    <th>Date</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td>
                        <strong>{exp.createdBy?.name || 'Unknown'}</strong>
                        <div className="muted">{exp.createdBy?.email || ''}</div>
                      </td>
                      <td>
                        <strong>{exp.title}</strong>
                        <div className="muted">{exp.category}</div>
                        {exp.description && <div className="muted">{exp.description}</div>}
                      </td>
                      <td>
                        {exp.currency} {exp.amount}
                      </td>
                      <td>{String(exp.expenseDate).slice(0, 10)}</td>
                      <td>
                        <div className="review-actions">
                          <input
                            type="text"
                            className="review-comment-input"
                            placeholder="Comment (required to reject)"
                            value={reviewComments[exp.id] || ''}
                            onChange={(e) =>
                              setReviewComments({ ...reviewComments, [exp.id]: e.target.value })
                            }
                          />
                          <div className="review-buttons">
                            <button
                              type="button"
                              className="btn btn-approve"
                              disabled={reviewingId === exp.id}
                              onClick={() => handleReview(exp.id, 'APPROVED')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-reject"
                              disabled={reviewingId === exp.id}
                              onClick={() => handleReview(exp.id, 'REJECTED')}
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
