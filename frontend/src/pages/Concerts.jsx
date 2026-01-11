import { useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'

function Concerts() {
    const {
        account,
        provider,
        factoryContract,
        ConcertTicketABI,
        signer,
        connectWallet,
        readOnlyProvider,
        readOnlyFactoryContract
    } = useContext(Web3Context)
    const [concerts, setConcerts] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadConcerts()
    }, [factoryContract, readOnlyFactoryContract])

    const loadConcerts = async () => {
        try {
            setLoading(true)

            // Use connected factory if available, otherwise use read-only
            const activeFactory = factoryContract || readOnlyFactoryContract
            const activeProvider = signer || provider || readOnlyProvider

            if (!activeFactory) {
                // No contracts available at all
                setConcerts([])
                return
            }

            const allConcerts = await activeFactory.getAllConcerts()

            const concertData = await Promise.all(
                allConcerts.map(async (concert, index) => {
                    try {
                        const ticketContract = new ethers.Contract(
                            concert.concertAddress,
                            ConcertTicketABI.abi,
                            activeProvider
                        )

                        const info = await ticketContract.getConcertInfo()

                        return {
                            id: index,
                            address: concert.concertAddress,
                            name: info._concertName || concert.name,
                            venue: info._venue || concert.venue,
                            eventDate: Number(info._eventDate || concert.eventDate),
                            vendor: info._vendor || concert.vendor,
                            totalCapacity: Number(info.totalCapacity),
                            totalSold: Number(info.totalSold)
                        }
                    } catch (err) {
                        console.error('Error loading concert:', err)
                        return null
                    }
                })
            )

            setConcerts(concertData.filter(c => c !== null))
        } catch (err) {
            console.error('Error loading concerts:', err)
        } finally {
            setLoading(false)
        }
    }

    const formatDate = (timestamp) => {
        const date = new Date(timestamp * 1000)
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    const getAvailability = (sold, capacity) => {
        const available = capacity - sold
        const percentage = (available / capacity) * 100
        if (percentage > 50) return { text: 'Available', color: 'var(--success)' }
        if (percentage > 20) return { text: 'Selling Fast', color: 'var(--warning)' }
        if (percentage > 0) return { text: 'Almost Sold Out', color: 'var(--error)' }
        return { text: 'Sold Out', color: 'var(--error)' }
    }

    return (
        <div className="container">
            <div className="page-header">
                <h1>🎸 Upcoming Concerts</h1>
                <p>Discover amazing live events and get your NFT tickets</p>
            </div>

            {loading ? (
                <div className="loading">
                    <div className="spinner"></div>
                </div>
            ) : concerts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                    <p style={{ color: 'var(--gray)', marginBottom: '1rem' }}>
                        No concerts available yet.
                    </p>
                    <Link to="/vendor/create" className="btn btn-primary">
                        Create First Concert
                    </Link>
                </div>
            ) : (
                <div className="grid grid-3">
                    {concerts.map((concert) => {
                        const availability = getAvailability(concert.totalSold, concert.totalCapacity)
                        return (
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
                                            <span>Status</span>
                                            <span style={{ color: availability.color }}>{availability.text}</span>
                                        </div>
                                    </div>

                                    <Link
                                        to={`/concert/${concert.address}`}
                                        className="btn btn-primary"
                                        style={{ width: '100%' }}
                                    >
                                        View Details
                                    </Link>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default Concerts
