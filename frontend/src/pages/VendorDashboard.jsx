import { useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function VendorDashboard() {
    const { account, signer, factoryContract, ConcertTicketABI } = useContext(Web3Context)
    const [concerts, setConcerts] = useState([])
    const [loading, setLoading] = useState(true)
    const [stats, setStats] = useState({
        totalConcerts: 0,
        totalTicketsSold: 0,
        totalRevenue: '0'
    })

    // Transaction modal state
    const [txModal, setTxModal] = useState({
        isOpen: false,
        txHash: '',
        status: 'pending',
        title: '',
        message: ''
    })

    useEffect(() => {
        if (account && factoryContract) {
            loadVendorConcerts()
        }
    }, [account, factoryContract])

    const loadVendorConcerts = async () => {
        try {
            setLoading(true)

            const vendorConcertIds = await factoryContract.getVendorConcerts(account)
            const allConcerts = await factoryContract.getAllConcerts()

            let totalSold = 0
            let totalRevenue = BigInt(0)

            const vendorConcerts = await Promise.all(
                vendorConcertIds.map(async (id) => {
                    const concert = allConcerts[Number(id)]

                    const ticketContract = new ethers.Contract(
                        concert.concertAddress,
                        ConcertTicketABI.abi,
                        signer
                    )

                    const info = await ticketContract.getConcertInfo()
                    const sold = Number(info.totalSold)
                    totalSold += sold

                    // Calculate revenue from categories
                    const categoryCount = await ticketContract.getCategoryCount()
                    for (let i = 0; i < categoryCount; i++) {
                        const cat = await ticketContract.getCategoryInfo(i)
                        totalRevenue += BigInt(cat.price) * BigInt(cat.sold)
                    }

                    return {
                        id: Number(id),
                        address: concert.concertAddress,
                        name: info._concertName,
                        venue: info._venue,
                        eventDate: Number(info._eventDate),
                        totalCapacity: Number(info.totalCapacity),
                        totalSold: sold
                    }
                })
            )

            setConcerts(vendorConcerts)
            setStats({
                totalConcerts: vendorConcerts.length,
                totalTicketsSold: totalSold,
                totalRevenue: ethers.formatEther(totalRevenue)
            })
        } catch (err) {
            console.error('Error loading vendor concerts:', err)
        } finally {
            setLoading(false)
        }
    }

    const withdrawFunds = async (concertAddress, concertName) => {
        try {
            const ticketContract = new ethers.Contract(
                concertAddress,
                ConcertTicketABI.abi,
                signer
            )

            const tx = await ticketContract.withdraw()

            // Show pending modal
            setTxModal({
                isOpen: true,
                txHash: tx.hash,
                status: 'pending',
                title: 'Withdrawing Funds',
                message: `Withdrawing funds from ${concertName}...`
            })

            await tx.wait()

            // Update to success
            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Withdrawal Successful!',
                message: `Funds have been withdrawn from ${concertName}!`
            }))
        } catch (err) {
            console.error('Withdraw error:', err)

            // Check if user rejected/cancelled
            const isUserRejected = err.code === 'ACTION_REJECTED' ||
                err.code === 4001 ||
                err.message?.includes('user rejected') ||
                err.message?.includes('User denied')

            setTxModal({
                isOpen: true,
                txHash: '',
                status: 'error',
                title: isUserRejected ? 'Transaction Cancelled' : 'Transaction Failed',
                message: isUserRejected
                    ? 'You cancelled the transaction in your wallet.'
                    : (err.message || 'Failed to withdraw funds')
            })
        }
    }

    const formatDate = (timestamp) => {
        const date = new Date(timestamp * 1000)
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    if (!account) {
        return (
            <div className="container">
                <div className="page-header">
                    <h1>🎤 Vendor Dashboard</h1>
                    <p>Manage your concerts and ticket sales</p>
                </div>
                <div className="alert alert-warning" style={{ textAlign: 'center' }}>
                    Please connect your wallet to access the vendor dashboard
                </div>
            </div>
        )
    }

    return (
        <div className="container">
            <div className="page-header">
                <h1>🎤 Vendor Dashboard</h1>
                <p>Manage your concerts and ticket sales</p>
            </div>

            <div className="stats">
                <div className="stat-card">
                    <div className="stat-value">{stats.totalConcerts}</div>
                    <div className="stat-label">Total Concerts</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{stats.totalTicketsSold}</div>
                    <div className="stat-label">Tickets Sold</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{parseFloat(stats.totalRevenue).toFixed(4)}</div>
                    <div className="stat-label">Revenue (ETH)</div>
                </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h2>Your Concerts</h2>
                <Link to="/vendor/create" className="btn btn-primary">
                    ➕ Create Concert
                </Link>
            </div>

            {loading ? (
                <div className="loading">
                    <div className="spinner"></div>
                </div>
            ) : concerts.length === 0 ? (
                <div className="glass" style={{ padding: '3rem', textAlign: 'center' }}>
                    <p style={{ color: 'var(--gray)', marginBottom: '1rem' }}>
                        You haven't created any concerts yet.
                    </p>
                    <Link to="/vendor/create" className="btn btn-primary">
                        Create Your First Concert
                    </Link>
                </div>
            ) : (
                <div className="grid grid-3">
                    {concerts.map((concert) => (
                        <div key={concert.id} className="card fade-in">
                            <div
                                className="card-image"
                                style={{
                                    background: 'linear-gradient(135deg, #e94560, #0f3460)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '4rem'
                                }}
                            >
                                🎵
                            </div>
                            <div className="card-content">
                                <h3 className="card-title">{concert.name}</h3>
                                <p className="card-subtitle">📍 {concert.venue}</p>

                                <div className="card-info">
                                    <div className="card-info-item">
                                        <span>Date</span>
                                        <span>{formatDate(concert.eventDate)}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span>Tickets Sold</span>
                                        <span>{concert.totalSold} / {concert.totalCapacity}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span>Sell Rate</span>
                                        <span>{((concert.totalSold / concert.totalCapacity) * 100).toFixed(1)}%</span>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                                    <Link
                                        to={`/concert/${concert.address}`}
                                        className="btn btn-secondary"
                                        style={{ flex: 1 }}
                                    >
                                        View
                                    </Link>
                                    <button
                                        className="btn btn-success"
                                        style={{ flex: 1 }}
                                        onClick={() => withdrawFunds(concert.address, concert.name)}
                                    >
                                        Withdraw
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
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

export default VendorDashboard
