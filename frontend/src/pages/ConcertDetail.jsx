import { useState, useEffect, useContext } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function ConcertDetail() {
    const { address } = useParams()
    const navigate = useNavigate()
    const {
        account,
        signer,
        provider,
        ConcertTicketABI,
        connectWallet,
        readOnlyProvider
    } = useContext(Web3Context)

    const [concert, setConcert] = useState(null)
    const [categories, setCategories] = useState([])
    const [selectedCategory, setSelectedCategory] = useState(null)
    const [loading, setLoading] = useState(true)
    const [purchasing, setPurchasing] = useState(false)
    const [error, setError] = useState(null)
    const [success, setSuccess] = useState(null)

    // Transaction modal state
    const [txModal, setTxModal] = useState({
        isOpen: false,
        txHash: '',
        status: 'pending',
        title: '',
        message: ''
    })

    useEffect(() => {
        loadConcertDetails()
    }, [address, signer, readOnlyProvider])

    const loadConcertDetails = async () => {
        try {
            setLoading(true)

            // Validate that address is a valid Ethereum address
            if (!address || !ethers.isAddress(address)) {
                setError('Invalid concert address')
                setLoading(false)
                return
            }

            // Use signer if connected, otherwise use read-only provider
            const activeProvider = signer || provider || readOnlyProvider

            if (!activeProvider) {
                setError('Provider not available')
                setLoading(false)
                return
            }

            const ticketContract = new ethers.Contract(
                address,
                ConcertTicketABI.abi,
                activeProvider
            )

            const info = await ticketContract.getConcertInfo()
            setConcert({
                name: info._concertName,
                venue: info._venue,
                eventDate: Number(info._eventDate),
                vendor: info._vendor,
                totalCapacity: Number(info.totalCapacity),
                totalSold: Number(info.totalSold)
            })

            const categoryCount = await ticketContract.getCategoryCount()
            const cats = []

            for (let i = 0; i < categoryCount; i++) {
                const catInfo = await ticketContract.getCategoryInfo(i)
                cats.push({
                    id: i,
                    name: catInfo.name,
                    price: ethers.formatEther(catInfo.price),
                    capacity: Number(catInfo.capacity),
                    sold: Number(catInfo.sold),
                    available: Number(catInfo.available)
                })
            }

            setCategories(cats)
        } catch (err) {
            console.error('Error loading concert:', err)
            setError('Failed to load concert details')
        } finally {
            setLoading(false)
        }
    }

    const purchaseTicket = async (categoryId) => {
        if (!account) {
            setError('Please connect your wallet first')
            return
        }

        try {
            setPurchasing(true)
            setError(null)
            setSuccess(null)

            const category = categories[categoryId]
            const ticketContract = new ethers.Contract(
                address,
                ConcertTicketABI.abi,
                signer
            )

            // Generate metadata via backend
            const metadataResponse = await fetch('/api/metadata/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tokenId: concert.totalSold + 1,
                    concertAddress: address,
                    concertName: concert.name,
                    venue: concert.venue,
                    eventDate: concert.eventDate,
                    category: category.name,
                    price: category.price,
                    ownerAddress: account,
                    originalBuyer: account,
                    isUsed: false
                })
            })

            let tokenURI = ''
            if (metadataResponse.ok) {
                const metadata = await metadataResponse.json()
                tokenURI = metadata.data.metadataUri
            }

            // Mint ticket
            const tx = await ticketContract.mintTicket(
                categoryId,
                account,
                tokenURI || '',
                { value: ethers.parseEther(category.price) }
            )

            // Show pending modal with tx hash
            setTxModal({
                isOpen: true,
                txHash: tx.hash,
                status: 'pending',
                title: 'Purchasing Ticket',
                message: `Buying ${category.name} ticket for ${category.price} ETH...`
            })

            await tx.wait()

            // Update to success
            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Purchase Successful!',
                message: `Successfully purchased ${category.name} ticket!`
            }))

            setSuccess(`Successfully purchased ${category.name} ticket!`)
            loadConcertDetails()
        } catch (err) {
            console.error('Purchase error:', err)

            // Check if user cancelled/rejected the transaction
            const isUserCancelled = err.code === 'ACTION_REJECTED' ||
                err.code === 4001 ||
                err.message?.includes('user rejected') ||
                err.message?.includes('User denied')

            if (isUserCancelled) {
                setError('Transaction was cancelled')
                setTxModal({
                    isOpen: true,
                    txHash: '',
                    status: 'error',
                    title: '❌ Transaction Cancelled',
                    message: 'You cancelled the transaction in MetaMask. No funds were charged.'
                })
            } else {
                setError(err.message || 'Failed to purchase ticket')
                setTxModal(prev => ({
                    ...prev,
                    isOpen: true,
                    status: 'error',
                    title: 'Transaction Failed',
                    message: err.reason || err.message || 'Failed to purchase ticket'
                }))
            }
        } finally {
            setPurchasing(false)
        }
    }

    const formatDate = (timestamp) => {
        const date = new Date(timestamp * 1000)
        return date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (loading) {
        return (
            <div className="container">
                <div className="loading">
                    <div className="spinner"></div>
                </div>
            </div>
        )
    }

    return (
        <div className="container">
            <button
                onClick={() => navigate('/concerts')}
                className="btn btn-secondary"
                style={{ marginBottom: '2rem' }}
            >
                ← Back to Concerts
            </button>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="glass" style={{ padding: '2rem', marginBottom: '2rem' }}>
                <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                    <div
                        style={{
                            width: '300px',
                            height: '300px',
                            background: 'linear-gradient(135deg, #e94560, #0f3460)',
                            borderRadius: 'var(--radius)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '8rem'
                        }}
                    >
                        🎵
                    </div>

                    <div style={{ flex: 1, minWidth: '300px' }}>
                        <h1 style={{ marginBottom: '1rem' }}>{concert?.name}</h1>
                        <p style={{ color: 'var(--gray)', marginBottom: '1.5rem', fontSize: '1.25rem' }}>
                            📍 {concert?.venue}
                        </p>

                        <div style={{ display: 'grid', gap: '1rem', marginBottom: '1.5rem' }}>
                            <div>
                                <span style={{ color: 'var(--gray)' }}>📅 Date: </span>
                                <span>{formatDate(concert?.eventDate)}</span>
                            </div>
                            <div>
                                <span style={{ color: 'var(--gray)' }}>🎫 Tickets: </span>
                                <span>{concert?.totalSold} / {concert?.totalCapacity} sold</span>
                            </div>
                            <div>
                                <span style={{ color: 'var(--gray)' }}>👤 Vendor: </span>
                                <span>{concert?.vendor?.slice(0, 10)}...</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <h2 style={{ marginBottom: '1.5rem' }}>🎫 Select Ticket Category</h2>

            <div className="grid grid-3">
                {categories.map((category) => (
                    <div
                        key={category.id}
                        className={`card ${selectedCategory === category.id ? 'selected' : ''}`}
                        onClick={() => setSelectedCategory(category.id)}
                        style={{
                            cursor: 'pointer',
                            border: selectedCategory === category.id ? '2px solid var(--primary)' : undefined
                        }}
                    >
                        <div className="card-content">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <span className="category-badge">{category.name}</span>
                                <span className={`status-badge ${category.available > 0 ? 'valid' : 'used'}`}>
                                    {category.available > 0 ? 'Available' : 'Sold Out'}
                                </span>
                            </div>

                            <div className="price-tag" style={{ marginBottom: '1rem' }}>
                                {category.price} <span>ETH</span>
                            </div>

                            <div className="card-info">
                                <div className="card-info-item">
                                    <span>Capacity</span>
                                    <span>{category.capacity}</span>
                                </div>
                                <div className="card-info-item">
                                    <span>Sold</span>
                                    <span>{category.sold}</span>
                                </div>
                                <div className="card-info-item">
                                    <span>Available</span>
                                    <span style={{ color: category.available > 0 ? 'var(--success)' : 'var(--error)' }}>
                                        {category.available}
                                    </span>
                                </div>
                            </div>

                            {!account ? (
                                <button
                                    className="btn btn-success"
                                    style={{ width: '100%' }}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        connectWallet()
                                    }}
                                >
                                    🔌 Connect Wallet to Buy
                                </button>
                            ) : (
                                <button
                                    className="btn btn-primary"
                                    style={{ width: '100%' }}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        purchaseTicket(category.id)
                                    }}
                                    disabled={purchasing || category.available === 0}
                                >
                                    {purchasing ? 'Processing...' : category.available === 0 ? 'Sold Out' : 'Buy Ticket'}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {!account && (
                <div className="alert alert-warning" style={{ marginTop: '2rem', textAlign: 'center' }}>
                    Please connect your wallet to purchase tickets
                </div>
            )}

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

export default ConcertDetail
