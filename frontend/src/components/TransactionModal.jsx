import { useState, useEffect } from 'react'

function TransactionModal({ isOpen, onClose, txHash, status, title, message }) {
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        if (copied) {
            const timer = setTimeout(() => setCopied(false), 2000)
            return () => clearTimeout(timer)
        }
    }, [copied])

    if (!isOpen) return null

    const copyToClipboard = () => {
        navigator.clipboard.writeText(txHash)
        setCopied(true)
    }

    const getStatusColor = () => {
        switch (status) {
            case 'pending': return 'var(--warning)'
            case 'success': return 'var(--success)'
            case 'error': return 'var(--error)'
            default: return 'var(--gray)'
        }
    }

    const getStatusIcon = () => {
        switch (status) {
            case 'pending': return '⏳'
            case 'success': return '✅'
            case 'error': return '❌'
            default: return '📋'
        }
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: '500px' }}
            >
                <div className="modal-header">
                    <h3 className="modal-title">{getStatusIcon()} {title || 'Transaction'}</h3>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <div style={{
                    textAlign: 'center',
                    padding: '1rem 0',
                    borderBottom: '1px solid var(--glass-border)',
                    marginBottom: '1.5rem'
                }}>
                    <div style={{
                        fontSize: '4rem',
                        marginBottom: '0.5rem',
                        animation: status === 'pending' ? 'spin 2s linear infinite' : 'none'
                    }}>
                        {getStatusIcon()}
                    </div>
                    <p style={{
                        color: getStatusColor(),
                        fontWeight: '600',
                        fontSize: '1.1rem'
                    }}>
                        {status === 'pending' && 'Transaction Pending...'}
                        {status === 'success' && 'Transaction Successful!'}
                        {status === 'error' && 'Transaction Failed'}
                    </p>
                    {message && (
                        <p style={{ color: 'var(--gray)', marginTop: '0.5rem' }}>
                            {message}
                        </p>
                    )}
                </div>

                {txHash && (
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{
                            display: 'block',
                            marginBottom: '0.5rem',
                            color: 'var(--gray)',
                            fontSize: '0.9rem'
                        }}>
                            Transaction Hash:
                        </label>
                        <div style={{
                            display: 'flex',
                            gap: '0.5rem',
                            alignItems: 'center'
                        }}>
                            <input
                                type="text"
                                value={txHash}
                                readOnly
                                className="form-input"
                                style={{
                                    fontSize: '0.85rem',
                                    fontFamily: 'monospace',
                                    flex: 1
                                }}
                            />
                            <button
                                onClick={copyToClipboard}
                                className="btn btn-secondary"
                                style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}
                            >
                                {copied ? '✓ Copied!' : '📋 Copy'}
                            </button>
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {txHash && (
                        <a
                            href={`https://sepolia.etherscan.io/tx/${txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary"
                            style={{ flex: 1, textAlign: 'center' }}
                        >
                            🔍 View on Etherscan
                        </a>
                    )}
                    <button
                        onClick={onClose}
                        className="btn btn-secondary"
                        style={{ flex: txHash ? 0 : 1 }}
                    >
                        {status === 'success' ? 'Close' : 'Dismiss'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default TransactionModal
