import { useState, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function CreateConcert() {
    const navigate = useNavigate()
    const { account, factoryContract } = useContext(Web3Context)

    const [formData, setFormData] = useState({
        name: '',
        symbol: '',
        venue: '',
        eventDate: '',
        eventTime: ''
    })

    const [categories, setCategories] = useState([
        { name: 'Regular', price: '0.01', capacity: 100 }
    ])

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)

    // Transaction modal state
    const [txModal, setTxModal] = useState({
        isOpen: false,
        txHash: '',
        status: 'pending',
        title: '',
        message: ''
    })

    const handleInputChange = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const handleCategoryChange = (index, field, value) => {
        const newCategories = [...categories]
        newCategories[index][field] = value
        setCategories(newCategories)
    }

    const addCategory = () => {
        setCategories([...categories, { name: '', price: '0.01', capacity: 50 }])
    }

    const removeCategory = (index) => {
        if (categories.length > 1) {
            setCategories(categories.filter((_, i) => i !== index))
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!account) {
            setError('Please connect your wallet first')
            return
        }

        if (!factoryContract) {
            setError('Contract not initialized. Please make sure you are connected to Sepolia.')
            return
        }

        try {
            setLoading(true)
            setError(null)

            // Validate
            if (!formData.name || !formData.venue || !formData.eventDate) {
                throw new Error('Please fill in all required fields')
            }

            if (categories.some(c => !c.name || !c.price || !c.capacity)) {
                throw new Error('Please fill in all category fields')
            }

            // Calculate timestamp
            const dateTime = new Date(`${formData.eventDate}T${formData.eventTime || '19:00'}`)
            const eventTimestamp = Math.floor(dateTime.getTime() / 1000)

            if (eventTimestamp <= Math.floor(Date.now() / 1000)) {
                throw new Error('Event date must be in the future')
            }

            // Prepare category data
            const categoryNames = categories.map(c => c.name)
            const prices = categories.map(c => ethers.parseEther(c.price.toString()))
            const capacities = categories.map(c => parseInt(c.capacity))

            // Generate symbol from name
            const symbol = formData.symbol || formData.name.toUpperCase().replace(/\s+/g, '').slice(0, 5)

            // Create concert
            const tx = await factoryContract.createConcert(
                formData.name,
                symbol,
                formData.venue,
                eventTimestamp,
                categoryNames,
                prices,
                capacities
            )

            // Show pending modal with tx hash
            setTxModal({
                isOpen: true,
                txHash: tx.hash,
                status: 'pending',
                title: 'Creating Concert',
                message: `Deploying ${formData.name} contract to blockchain...`
            })

            const receipt = await tx.wait()

            // Update to success
            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Concert Created!',
                message: `${formData.name} has been successfully created!`
            }))

            // Get the created concert address from event
            const event = receipt.logs.find(log => {
                try {
                    return factoryContract.interface.parseLog(log)?.name === 'ConcertCreated'
                } catch {
                    return false
                }
            })

            if (event) {
                const parsedEvent = factoryContract.interface.parseLog(event)
                console.log('Concert created at:', parsedEvent.args.concertAddress)
            }

            // Don't navigate immediately, let user see the success modal
            setTimeout(() => navigate('/vendor'), 2000)
        } catch (err) {
            console.error('Create concert error:', err)
            setError(err.message || 'Failed to create concert')

            // Show error modal
            setTxModal(prev => ({
                ...prev,
                isOpen: true,
                status: 'error',
                title: 'Transaction Failed',
                message: err.message || 'Failed to create concert'
            }))
        } finally {
            setLoading(false)
        }
    }

    if (!account) {
        return (
            <div className="container">
                <div className="page-header">
                    <h1>➕ Create Concert</h1>
                    <p>Set up your event and start selling tickets</p>
                </div>
                <div className="alert alert-warning" style={{ textAlign: 'center' }}>
                    Please connect your wallet to create a concert
                </div>
            </div>
        )
    }

    return (
        <div className="container" style={{ maxWidth: '800px' }}>
            <div className="page-header">
                <h1>➕ Create Concert</h1>
                <p>Set up your event and start selling tickets</p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="glass" style={{ padding: '2rem' }}>
                <h3 style={{ marginBottom: '1.5rem' }}>📋 Concert Details</h3>

                <div className="form-group">
                    <label className="form-label">Concert Name *</label>
                    <input
                        type="text"
                        name="name"
                        className="form-input"
                        placeholder="e.g. Rock Festival 2026"
                        value={formData.name}
                        onChange={handleInputChange}
                        required
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Token Symbol (optional)</label>
                    <input
                        type="text"
                        name="symbol"
                        className="form-input"
                        placeholder="e.g. ROCK26"
                        maxLength={10}
                        value={formData.symbol}
                        onChange={handleInputChange}
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Venue *</label>
                    <input
                        type="text"
                        name="venue"
                        className="form-input"
                        placeholder="e.g. Madison Square Garden, New York"
                        value={formData.venue}
                        onChange={handleInputChange}
                        required
                    />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                        <label className="form-label">Event Date *</label>
                        <input
                            type="date"
                            name="eventDate"
                            className="form-input"
                            value={formData.eventDate}
                            onChange={handleInputChange}
                            min={new Date().toISOString().split('T')[0]}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Event Time</label>
                        <input
                            type="time"
                            name="eventTime"
                            className="form-input"
                            value={formData.eventTime}
                            onChange={handleInputChange}
                        />
                    </div>
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '2rem 0' }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h3>🎫 Ticket Categories</h3>
                    <button type="button" className="btn btn-secondary" onClick={addCategory}>
                        + Add Category
                    </button>
                </div>

                {categories.map((category, index) => (
                    <div
                        key={index}
                        className="glass"
                        style={{
                            padding: '1.5rem',
                            marginBottom: '1rem',
                            background: 'rgba(255,255,255,0.02)'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                            <span style={{ fontWeight: '600' }}>Category {index + 1}</span>
                            {categories.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => removeCategory(index)}
                                    style={{
                                        background: 'none',
                                        color: 'var(--error)',
                                        border: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    🗑️ Remove
                                </button>
                            )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Name</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. VIP"
                                    value={category.name}
                                    onChange={(e) => handleCategoryChange(index, 'name', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Price (ETH)</label>
                                <input
                                    type="number"
                                    step="0.001"
                                    min="0.001"
                                    className="form-input"
                                    placeholder="0.05"
                                    value={category.price}
                                    onChange={(e) => handleCategoryChange(index, 'price', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Capacity</label>
                                <input
                                    type="number"
                                    min="1"
                                    className="form-input"
                                    placeholder="100"
                                    value={category.capacity}
                                    onChange={(e) => handleCategoryChange(index, 'capacity', e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                    </div>
                ))}

                <div style={{
                    background: 'var(--glass-bg)',
                    padding: '1rem',
                    borderRadius: 'var(--radius-sm)',
                    marginBottom: '1.5rem'
                }}>
                    <p style={{ fontWeight: '600', marginBottom: '0.5rem' }}>Summary</p>
                    <p style={{ color: 'var(--gray)' }}>
                        Total Capacity: {categories.reduce((sum, c) => sum + (parseInt(c.capacity) || 0), 0)} tickets
                    </p>
                </div>

                <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '1rem' }}
                    disabled={loading}
                >
                    {loading ? '⏳ Creating Concert...' : '🚀 Create Concert'}
                </button>
            </form>

            {/* Transaction Modal */}
            <TransactionModal
                isOpen={txModal.isOpen}
                onClose={() => setTxModal(prev => ({ ...prev, isOpen: false }))}
                txHash={txModal.txHash}
                status={txModal.status}
                title={txModal.title}
                message={txModal.message}
            />
        </div>
    )
}

export default CreateConcert
