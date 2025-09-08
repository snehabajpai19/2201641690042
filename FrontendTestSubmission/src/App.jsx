import { useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000'

function App() {
  const [url, setUrl] = useState('')
  const [validity, setValidity] = useState('')
  const [shortcode, setShortcode] = useState('')
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('')

  const create = async () => {
    if (!url.trim()) { setStatus('Enter a valid URL'); return }
    setStatus('Submitting...')
    setResult(null)
    try {
      const res = await fetch(`${API_BASE}/shorturls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          validityMinutes: validity || undefined,
          shortcode: shortcode || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Request failed')
      setResult(data)
      setStatus('Created successfully')
    } catch (e) {
      setStatus(`Error: ${e.message}. API_BASE=${API_BASE}`)
    }
  }

  return (
    <div className="container">
      <h1>URL Shortener</h1>
      <div className="row">
        <input className="u" placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input className="v" placeholder="validity (min, default 30)" value={validity} onChange={(e) => setValidity(e.target.value)} />
        <input className="s" placeholder="shortcode (optional)" value={shortcode} onChange={(e) => setShortcode(e.target.value)} />
      </div>
      <div className="actions">
        <button onClick={create}>Create Short Link</button>
      </div>
      <p className="status">{status}</p>
      {result && (
        <div className="card">
          <div>Short: <a href={result.shortLink} target="_blank" rel="noreferrer">{result.shortLink}</a></div>
          <div>Expires: <code>{result.expiry}</code></div>
          <div className="muted">Code: <code>{result.code}</code></div>
        </div>
      )}
    </div>
  )
}

export default App
