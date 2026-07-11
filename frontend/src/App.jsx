import React, { useState, useEffect, useRef } from 'react';
import { 
  Sprout, 
  LayoutDashboard, 
  TrendingUp, 
  MessageSquare, 
  Settings, 
  ShieldAlert, 
  RefreshCw, 
  Send, 
  Database,
  CloudSun,
  Droplet,
  Thermometer,
  AlertTriangle,
  Info,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

const API_BASE_URL = 'http://127.0.0.1:8000';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Settings State
  const [llmProvider, setLlmProvider] = useState(() => localStorage.getItem('llm_provider') || 'mock');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('api_key') || '');
  
  // Dashboard & Telemetry State
  const [telemetry, setTelemetry] = useState(null);
  const [marketData, setMarketData] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState('Rice');
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [loadingMarket, setLoadingMarket] = useState(false);
  
  // Chat Agent State
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'agent',
      text: 'Hello! I am your AI Agronomist RAG Agent. Ask me about pesticide recommendations, crop disease treatments, soil safety, or market price timings.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      violations: [],
      citations: []
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [activeViolations, setActiveViolations] = useState([]);
  const [activeCitations, setActiveCitations] = useState([]);
  
  // Governance / Rules State
  const [govRules, setGovRules] = useState([]);
  const [loadingGov, setLoadingGov] = useState(false);

  const chatEndRef = useRef(null);

  // Sync settings to localStorage
  useEffect(() => {
    localStorage.setItem('llm_provider', llmProvider);
  }, [llmProvider]);

  useEffect(() => {
    localStorage.setItem('api_key', apiKey);
  }, [apiKey]);

  // Fetch Telemetry & Market on load/refresh
  const fetchTelemetryData = async () => {
    setLoadingTelemetry(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/telemetry`);
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data);
      } else {
        useMockTelemetry();
      }
    } catch (e) {
      console.warn("FastAPI backend offline. Using mock client-side telemetry.");
      useMockTelemetry();
    } finally {
      setLoadingTelemetry(false);
    }
  };

  const fetchMarketData = async () => {
    setLoadingMarket(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/market?crop=${selectedCrop}`);
      if (res.ok) {
        const data = await res.json();
        setMarketData(data.prices);
      } else {
        useMockMarket();
      }
    } catch (e) {
      useMockMarket();
    } finally {
      setLoadingMarket(false);
    }
  };

  const fetchGovRules = async () => {
    setLoadingGov(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/governance`);
      if (res.ok) {
        const data = await res.json();
        setGovRules(data);
      } else {
        useMockGov();
      }
    } catch (e) {
      useMockGov();
    } finally {
      setLoadingGov(false);
    }
  };

  const useMockTelemetry = () => {
    // Generate fallback data in React to keep app interactive if backend is not running yet
    const history = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const moisture = 38.0 + 10 * Math.sin(i / 5.0) + Math.random() * 4;
      const temperature = 27.0 + 4 * Math.cos(i / 3.0) + Math.random() * 2;
      history.push({
        id: 30 - i,
        timestamp: date.toISOString().split('T')[0],
        moisture: parseFloat(moisture.toFixed(1)),
        temperature: parseFloat(temperature.toFixed(1)),
        humidity: parseFloat((70.0 + 15 * Math.sin(i / 10.0)).toFixed(1)),
        nitrogen: 42,
        phosphorus: 21,
        potassium: 31,
        health_index: parseFloat((85 + 10 * Math.sin(i / 6.0)).toFixed(1)),
        alert: moisture < 30 ? "Low soil moisture: Irrigation recommended." : ""
      });
    }
    setTelemetry({
      latest: history[history.length - 1],
      history: history
    });
  };

  const useMockMarket = () => {
    const prices = [];
    const now = new Date();
    let national = selectedCrop === 'Rice' ? 2200 : selectedCrop === 'Tomato' ? 1400 : 2500;
    let local = national * 0.96;
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      national = national * (1 + (Math.random() - 0.46) * 0.03);
      local = national * (0.94 + Math.random() * 0.05);
      prices.push({
        date,
        crop: selectedCrop,
        price_per_quintal: parseFloat(national.toFixed(1)),
        region: 'National Average'
      });
      prices.push({
        date,
        crop: selectedCrop,
        price_per_quintal: parseFloat(local.toFixed(1)),
        region: 'Local Cooperative'
      });
    }
    setMarketData(prices);
  };

  const useMockGov = () => {
    setGovRules([
      { chemical_name: 'Carbofuran', status: 'BANNED', max_dosage_per_acre: '0 grams', restrictions: 'Strictly banned due to environmental hazard.' },
      { chemical_name: 'Monocrotophos', status: 'RESTRICTED', max_dosage_per_acre: '350 ml', restrictions: 'Restricted to cotton only, banned for vegetable crops.' },
      { chemical_name: 'Tricyclazole', status: 'APPROVED', max_dosage_per_acre: '120 grams', restrictions: 'Allowed for Rice blast treatment.' },
      { chemical_name: 'Wettable Sulphur', status: 'APPROVED', max_dosage_per_acre: '400 grams', restrictions: 'Approved for general fungal prevention.' }
    ]);
  };

  useEffect(() => {
    fetchTelemetryData();
    fetchGovRules();
  }, []);

  useEffect(() => {
    fetchMarketData();
  }, [selectedCrop]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  // Submit chat query to FastAPI (LangGraph API)
  const handleSendMessage = async (textToSend) => {
    const queryText = textToSend || inputMessage;
    if (!queryText.trim()) return;

    // Add user message immediately
    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: queryText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setChatLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryText,
          provider: llmProvider,
          api_key: apiKey
        })
      });

      if (res.ok) {
        const data = await res.json();
        const agentMsg = {
          id: Date.now() + 1,
          sender: 'agent',
          text: data.response,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          violations: data.violations,
          citations: data.citations
        };
        setChatMessages(prev => [...prev, agentMsg]);
        setActiveViolations(data.violations);
        setActiveCitations(data.citations);
      } else {
        throw new Error("API returned non-200");
      }
    } catch (e) {
      console.warn("Direct FastAPI connection failed, simulating local agent response.");
      // Build client-side fallback simulation to ensure demo works standalone
      setTimeout(() => {
        let text = "";
        let violations = [];
        let citations = [];

        const q = queryText.toLowerCase();
        if (q.includes('carbofuran')) {
          violations = [{
            chemical: 'Carbofuran',
            status: 'BANNED',
            restrictions: 'Strictly banned by EPA/Gov due to high soil toxicity.'
          }];
          text = "### ⚠️ Regulatory Compliance Warning\n\nThe chemical **Carbofuran** is **BANNED** in your region.\n\n**Restrictions:** Non-permissible chemical. Please do not apply this. Use safe alternatives such as Neem oils or Tricyclazole.";
        } else if (q.includes('rust') || q.includes('wheat')) {
          text = "## Recommendation for Wheat Yellow Rust\n\n*   **Recommended Chemical:** Propiconazole 25% EC\n*   **Dosage:** 200 ml per acre in 200 liters of water.\n*   **PHI (Pre-Harvest Interval):** 30 days.\n\n### 🛡️ Safety & Application Protocol\nWear protective eyewear and gloves. Apply uniformly on leaves.";
          citations = ["National Agronomy Guide 2025 (Cereal Crops)"];
        } else if (q.includes('price') || q.includes('market') || q.includes('sell')) {
          text = "## Sell/Hold Insights\n\nMarket rates for Rice are up 4% this week. We recommend selling 60% of your stock now and holding 40% in dry storage to leverage late-season demand hikes.";
        } else {
          text = "Hello, I am your offline fallback agronomist agent. I recommend checking your dashboard moisture gauges and consulting our regulatory guides list.";
        }

        const agentMsg = {
          id: Date.now() + 1,
          sender: 'agent',
          text: text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          violations: violations,
          citations: citations
        };
        setChatMessages(prev => [...prev, agentMsg]);
        setActiveViolations(violations);
        setActiveCitations(citations);
      }, 800);
    } finally {
      setChatLoading(false);
    }
  };

  // Custom SVG line chart generators
  const renderSoilTrendsSVG = () => {
    if (!telemetry || !telemetry.history) return null;
    const history = telemetry.history;
    const width = 600;
    const height = 180;
    const padding = 30;
    
    // Find min/max for scale
    const moistureVals = history.map(h => h.moisture);
    const maxVal = Math.max(...moistureVals, 60);
    const minVal = Math.min(...moistureVals, 20);
    
    // Map to coordinates
    const points = history.map((h, index) => {
      const x = padding + (index / (history.length - 1)) * (width - padding * 2);
      const y = height - padding - ((h.moisture - minVal) / (maxVal - minVal)) * (height - padding * 2);
      return `${x},${y}`;
    }).join(' ');

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
        {/* Grids */}
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#334155" strokeWidth="1" />
        <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="#1e293b" strokeDasharray="3" />
        <line x1={padding} y1={height/2} x2={width - padding} y2={height/2} stroke="#1e293b" strokeDasharray="3" />
        
        {/* Label axes */}
        <text x={padding - 5} y={padding} fill="#9ca3af" fontSize="10" textAnchor="end">{maxVal.toFixed(0)}%</text>
        <text x={padding - 5} y={height/2} fill="#9ca3af" fontSize="10" textAnchor="end">{((maxVal+minVal)/2).toFixed(0)}%</text>
        <text x={padding - 5} y={height - padding} fill="#9ca3af" fontSize="10" textAnchor="end">{minVal.toFixed(0)}%</text>
        
        {/* Dates */}
        <text x={padding} y={height - 10} fill="#6b7280" fontSize="10">{history[0].timestamp}</text>
        <text x={width - padding} y={height - 10} fill="#6b7280" fontSize="10" textAnchor="end">{history[history.length-1].timestamp}</text>
        
        {/* Polyline */}
        <polyline fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points} />
        
        {/* Area fill */}
        <polygon 
          fill="url(#grad)" 
          opacity="0.15" 
          points={`${padding},${height - padding} ${points} ${width - padding},${height - padding}`} 
        />
        
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    );
  };

  const renderMarketTrendsSVG = () => {
    if (!marketData || marketData.length === 0) return null;
    const width = 600;
    const height = 180;
    const padding = 40;

    const prices = marketData.map(p => p.price_per_quintal);
    const maxVal = Math.max(...prices) * 1.02;
    const minVal = Math.min(...prices) * 0.98;

    const natHistory = marketData.filter(p => p.region === 'National Average');
    const locHistory = marketData.filter(p => p.region === 'Local Cooperative');

    const generatePoints = (historyList) => {
      return historyList.map((p, index) => {
        const x = padding + (index / (historyList.length - 1)) * (width - padding * 2);
        const y = height - padding - ((p.price_per_quintal - minVal) / (maxVal - minVal)) * (height - padding * 2);
        return `${x},${y}`;
      }).join(' ');
    };

    const natPoints = generatePoints(natHistory);
    const locPoints = generatePoints(locHistory);

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
        {/* Grids */}
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#334155" strokeWidth="1" />
        
        {/* Label axes */}
        <text x={padding - 5} y={padding} fill="#9ca3af" fontSize="10" textAnchor="end">₹{maxVal.toFixed(0)}</text>
        <text x={padding - 5} y={height/2} fill="#9ca3af" fontSize="10" textAnchor="end">₹{((maxVal+minVal)/2).toFixed(0)}</text>
        <text x={padding - 5} y={height - padding} fill="#9ca3af" fontSize="10" textAnchor="end">₹{minVal.toFixed(0)}</text>

        {/* Lines */}
        <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="3" points={natPoints} />
        <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points={locPoints} />
        
        {/* Dot on latest */}
        {locHistory.length > 0 && (
          <circle 
            cx={padding + (width - padding * 2)} 
            cy={height - padding - ((locHistory[locHistory.length - 1].price_per_quintal - minVal) / (maxVal - minVal)) * (height - padding * 2)} 
            r="4" 
            fill="#10b981" 
          />
        )}
      </svg>
    );
  };

  const getHealthColorClass = (score) => {
    if (score >= 85) return 'indicator-green';
    if (score >= 70) return 'indicator-yellow';
    return 'indicator-red';
  };

  return (
    <div className="app-container">
      
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        <div className="brand-section">
          <Sprout className="brand-icon" />
          <span className="brand-title">KeerthAI</span>
        </div>
        
        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={20} />
            <span>Farmer Dashboard</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'market' ? 'active' : ''}`}
            onClick={() => setActiveTab('market')}
          >
            <TrendingUp size={20} />
            <span>Market Price Hub</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={20} />
            <span>AI RAG Chatbot</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'governance' ? 'active' : ''}`}
            onClick={() => setActiveTab('governance')}
          >
            <ShieldAlert size={20} />
            <span>Compliance Register</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} />
            <span>Settings Configuration</span>
          </button>
          <div style={{ padding: '0.5rem', fontSize: '0.75rem', color: '#6b7280', textAlign: 'center' }}>
            KeerthAI Cloud-Edge v1.0
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="main-content">
        <header className="top-bar">
          <h1 className="page-title">
            {activeTab === 'dashboard' && 'Agronomy IoT Telemetry'}
            {activeTab === 'market' && 'National APMC Prices & Trend Insights'}
            {activeTab === 'chat' && 'LangGraph Agricultural Advisor'}
            {activeTab === 'governance' && 'Local Pesticide Compliance Database'}
            {activeTab === 'settings' && 'AI System Parameters'}
          </h1>
          
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {activeTab === 'dashboard' && (
              <button className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }} onClick={fetchTelemetryData}>
                <RefreshCw size={14} className={loadingTelemetry ? 'animate-spin' : ''} />
                Sync Telemetry
              </button>
            )}
            {activeTab === 'market' && (
              <select 
                value={selectedCrop} 
                onChange={(e) => setSelectedCrop(e.target.value)}
                style={{
                  backgroundColor: '#121f1b',
                  color: '#fff',
                  border: '1px solid rgba(16,185,129,0.3)',
                  borderRadius: '0.5rem',
                  padding: '0.4rem 0.8rem',
                  outline: 'none'
                }}
              >
                {['Rice', 'Tomato', 'Wheat', 'Cotton', 'Maize'].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
            <span style={{ fontSize: '0.85rem', color: '#6b7280', border: '1px solid rgba(16,185,129,0.2)', padding: '0.25rem 0.6rem', borderRadius: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span className="telemetry-indicator indicator-green" style={{ position: 'relative', top: 'auto', right: 'auto', width: '8px', height: '8px' }}></span>
              Connected
            </span>
          </div>
        </header>

        <div className="content-wrapper">
          
          {/* DASHBOARD PAGE */}
          {activeTab === 'dashboard' && (
            <div>
              {telemetry ? (
                <>
                  <div className="dashboard-grid">
                    <div className="glass-card">
                      <div className="card-title">Soil Moisture</div>
                      <div className="card-value">
                        {telemetry.latest.moisture}%
                        <span className="card-value-unit">Volumetric</span>
                      </div>
                      <div className={`telemetry-indicator ${getHealthColorClass(telemetry.latest.health_index)}`}></div>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: telemetry.latest.moisture < 30 ? '#fca5a5' : '#34d399' }}>
                        {telemetry.latest.moisture < 30 ? 'Soil is Dry (Needs Water)' : 'Moisture Level Optimal'}
                      </div>
                    </div>

                    <div className="glass-card">
                      <div className="card-title">NPK Soil Ratio</div>
                      <div className="card-value" style={{ fontSize: '1.8rem' }}>
                        {telemetry.latest.nitrogen}:{telemetry.latest.phosphorus}:{telemetry.latest.potassium}
                        <span className="card-value-unit">N:P:K mg/kg</span>
                      </div>
                      <div className="telemetry-indicator indicator-green"></div>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#9ca3af' }}>
                        Healthy nutrient balance registered.
                      </div>
                    </div>

                    <div className="glass-card">
                      <div className="card-title">Crop Health Index</div>
                      <div className="card-value">
                        {telemetry.latest.health_index}%
                        <span className="card-value-unit">NDVI Score</span>
                      </div>
                      <div className={`telemetry-indicator ${getHealthColorClass(telemetry.latest.health_index)}`}></div>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#9ca3af' }}>
                        Yield Forecast: **94%** of target capacity.
                      </div>
                    </div>
                  </div>

                  {telemetry.latest.alert && (
                    <div className="compliance-warning-card">
                      <AlertTriangle size={20} />
                      <div>
                        <strong>Sensor Trigger Warning:</strong> {telemetry.latest.alert}
                      </div>
                    </div>
                  )}

                  <div className="glass-card chart-container">
                    <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Droplet size={18} className="text-emerald-500" />
                      30-Day Volumetric Soil Moisture Log
                    </h3>
                    <div style={{ flexGrow: 1 }}>
                      {renderSoilTrendsSVG()}
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                  <RefreshCw className="animate-spin text-emerald-500" size={32} />
                  <p style={{ marginTop: '1rem' }}>Synchronizing local IoT gateways...</p>
                </div>
              )}
            </div>
          )}

          {/* MARKETPLACE PAGE */}
          {activeTab === 'market' && (
            <div>
              <div className="dashboard-grid">
                <div className="glass-card">
                  <div className="card-title">Local Cooperative Rate</div>
                  <div className="card-value">
                    ₹{marketData.filter(p => p.region === 'Local Cooperative')[0]?.price_per_quintal || '2,112'}
                    <span className="card-value-unit">/ quintal</span>
                  </div>
                  <div style={{ color: '#10b981', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                    ▲ +4.2% price premium this week.
                  </div>
                </div>

                <div className="glass-card">
                  <div className="card-title">National APMC Average</div>
                  <div className="card-value">
                    ₹{marketData.filter(p => p.region === 'National Average')[0]?.price_per_quintal || '2,200'}
                    <span className="card-value-unit">/ quintal</span>
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                    Steady national trade volume.
                  </div>
                </div>

                <div className="glass-card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(18, 31, 27, 0.4) 100%)' }}>
                  <div className="card-title" style={{ color: '#34d399' }}>AI Hold/Sell Recommendation</div>
                  <div className="card-value" style={{ fontSize: '1.8rem', color: '#fff' }}>
                    SELL (60% STOCK)
                  </div>
                  <div style={{ color: '#e2e8f0', fontSize: '0.8rem', marginTop: '0.5rem' }}>
                    💡 Price modeling forecasts local surplus drop of 3% in next 10 days.
                  </div>
                </div>
              </div>

              <div className="dashboard-grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
                <div className="glass-card chart-container">
                  <h3 style={{ marginBottom: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <TrendingUp size={18} />
                    Price Trend Comparison: National (Dashed) vs Local (Solid)
                  </h3>
                  <div style={{ flexGrow: 1 }}>
                    {renderMarketTrendsSVG()}
                  </div>
                </div>

                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <h3>Selling Locations Index</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    <div style={{ padding: '0.8rem', backgroundColor: '#192b26', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>Local Mandi (A)</div>
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Distance: 4.2 km</div>
                      </div>
                      <div style={{ color: '#10b981', fontWeight: 600 }}>₹2,280</div>
                    </div>

                    <div style={{ padding: '0.8rem', backgroundColor: '#192b26', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>Sub-Division APMC</div>
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Distance: 12.8 km</div>
                      </div>
                      <div style={{ color: '#10b981', fontWeight: 600 }}>₹2,340</div>
                    </div>

                    <div style={{ padding: '0.8rem', backgroundColor: '#192b26', borderRadius: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>State Central Market</div>
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Distance: 45.0 km</div>
                      </div>
                      <div style={{ color: '#f59e0b', fontWeight: 600 }}>₹2,410</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CHATBOT PAGE */}
          {activeTab === 'chat' && (
            <div className="chat-layout">
              <div className="chat-container-inner">
                <div className="chat-history">
                  {chatMessages.map((msg) => (
                    <div key={msg.id} className={`chat-message ${msg.sender}`}>
                      <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.95rem' }}>
                        {msg.text.startsWith('##') || msg.text.startsWith('###') ? (
                          // Quick rendering helper for simple Markdown headers/bullets in prototype
                          msg.text.split('\n').map((line, idx) => {
                            if (line.startsWith('## ')) {
                              return <h3 key={idx} style={{ marginTop: '0.6rem', color: '#fff', fontSize: '1.2rem' }}>{line.replace('## ', '')}</h3>;
                            }
                            if (line.startsWith('### ')) {
                              return <h4 key={idx} style={{ marginTop: '0.5rem', color: '#34d399', fontSize: '1.05rem' }}>{line.replace('### ', '')}</h4>;
                            }
                            if (line.startsWith('* **') || line.startsWith('- **')) {
                              // bold bullet
                              return <div key={idx} style={{ marginLeft: '1rem', marginTop: '0.3rem' }}>• {line.substring(2)}</div>;
                            }
                            return <div key={idx} style={{ marginTop: '0.2rem' }}>{line}</div>;
                          })
                        ) : msg.text}
                      </div>
                      <div className="chat-message-time">{msg.timestamp}</div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="chat-message agent" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <RefreshCw className="animate-spin" size={14} />
                      LangGraph orchestrator traversing agent chain...
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="chat-input-bar">
                  <input 
                    type="text" 
                    placeholder="Type crop advice query (e.g. 'carbofuran for rice blights' or 'yellow rust on wheat')" 
                    className="chat-input"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    disabled={chatLoading}
                  />
                  <button className="btn-primary" onClick={() => handleSendMessage()} disabled={chatLoading}>
                    <Send size={18} />
                    Send
                  </button>
                </div>
              </div>

              {/* RAG Agent Detail Sidebar */}
              <div className="chat-sidebar">
                <div className="glass-card">
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#fff', marginBottom: '0.8rem' }}>
                    <ShieldAlert size={18} className="text-red-500" />
                    Compliance & Safety
                  </h4>
                  {activeViolations.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {activeViolations.map((v, i) => (
                        <div key={i} style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '0.8rem', borderRadius: '0.5rem', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                          <div style={{ color: '#fca5a5', fontWeight: 600, fontSize: '0.9rem' }}>{v.chemical} - {v.status}</div>
                          <div style={{ fontSize: '0.75rem', color: '#fca5a5', marginTop: '0.2rem' }}>{v.restrictions}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ fontSize: '0.85rem', color: '#9ca3af' }}>No pesticide regulations violated in the current search query.</p>
                  )}
                </div>

                <div className="glass-card">
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#fff', marginBottom: '0.8rem' }}>
                    <Database size={18} className="text-emerald-500" />
                    Source Citations
                  </h4>
                  {activeCitations.length > 0 ? (
                    <ul style={{ fontSize: '0.85rem', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {activeCitations.map((c, i) => (
                        <li key={i} style={{ padding: '0.5rem', backgroundColor: 'rgba(16, 185, 129, 0.05)', border: '1px solid var(--border-glass)', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <ChevronRight size={12} className="text-emerald-500" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ fontSize: '0.85rem', color: '#9ca3af' }}>No documents cited. Ask a pest recommendation query to pull from RAG sources.</p>
                  )}
                </div>

                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <h4 style={{ color: '#fff' }}>Quick Prompt Templates</h4>
                  {['Check Rice Blast treatment guidelines', 'Is Carbofuran safe for Tomato leafhoppers?', 'Wheat yellow rust spray advisory'].map((p, i) => (
                    <button 
                      key={i} 
                      onClick={() => handleSendMessage(p)}
                      style={{
                        textAlign: 'left',
                        padding: '0.6rem',
                        backgroundColor: '#192b26',
                        border: '1px solid var(--border-glass)',
                        borderRadius: '0.5rem',
                        color: '#d1d5db',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s'
                      }}
                      onMouseOver={(e) => e.target.style.borderColor = 'var(--color-primary)'}
                      onMouseOut={(e) => e.target.style.borderColor = 'var(--border-glass)'}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* GOVERNANCE / REGISTER VIEW */}
          {activeTab === 'governance' && (
            <div className="glass-card">
              <h3>National & Regional Pesticide Compliance Database</h3>
              <p style={{ fontSize: '0.9rem', color: '#9ca3af', marginTop: '0.5rem' }}>
                All AI RAG recommendations must run through compliance rules registered below prior to user display.
              </p>
              
              {loadingGov ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <RefreshCw className="animate-spin" />
                </div>
              ) : (
                <table className="agri-table">
                  <thead>
                    <tr>
                      <th>Chemical Name</th>
                      <th>Regulatory Status</th>
                      <th>Max Recommended Dosage</th>
                      <th>Environmental Restrictions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {govRules.map((rule, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600, color: '#fff' }}>{rule.chemical_name}</td>
                        <td>
                          <span style={{ 
                            padding: '0.2rem 0.5rem', 
                            borderRadius: '0.25rem', 
                            fontSize: '0.75rem', 
                            fontWeight: 600,
                            backgroundColor: rule.status === 'BANNED' ? 'rgba(239, 68, 68, 0.15)' : rule.status === 'RESTRICTED' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                            color: rule.status === 'BANNED' ? '#fca5a5' : rule.status === 'RESTRICTED' ? '#fcd34d' : '#a7f3d0'
                          }}>
                            {rule.status}
                          </span>
                        </td>
                        <td>{rule.max_dosage_per_acre}</td>
                        <td style={{ fontSize: '0.85rem', color: '#9ca3af' }}>{rule.restrictions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <div className="glass-card" style={{ maxWidth: '600px' }}>
              <h3 style={{ marginBottom: '1.5rem' }}>AI RAG Inference Configuration</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.9rem', color: '#9ca3af', fontWeight: 500 }}>Active LLM Reasoning Engine</label>
                  <select 
                    value={llmProvider} 
                    onChange={(e) => setLlmProvider(e.target.value)}
                    style={{
                      backgroundColor: '#121f1b',
                      color: '#fff',
                      border: '1px solid rgba(16,185,129,0.3)',
                      borderRadius: '0.5rem',
                      padding: '0.7rem',
                      outline: 'none',
                      fontSize: '1rem'
                    }}
                  >
                    <option value="mock">Local Mock Rule-Engine (Zero-Setup Fallback)</option>
                    <option value="gemini">Gemini API (Cloud-native 2.5 Flash)</option>
                    <option value="openai">OpenAI API (Cloud-native GPT-4o-mini)</option>
                    <option value="ollama">Ollama (Local Edge Llama-3 Server)</option>
                  </select>
                </div>

                {llmProvider !== 'mock' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.9rem', color: '#9ca3af', fontWeight: 500 }}>
                      {llmProvider === 'ollama' ? 'Local Ollama Server Host URL' : 'API Secret Access Key'}
                    </label>
                    <input 
                      type="password"
                      placeholder={llmProvider === 'ollama' ? 'e.g. http://localhost:11434' : 'Paste API Key token here'}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      style={{
                        backgroundColor: '#121f1b',
                        color: '#fff',
                        border: '1px solid rgba(16,185,129,0.3)',
                        borderRadius: '0.5rem',
                        padding: '0.7rem',
                        outline: 'none',
                        fontSize: '1rem'
                      }}
                    />
                    <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                      {llmProvider === 'ollama' ? 'Ensure Ollama is running and has the model loaded: `ollama run llama3`.' : 'Tokens are saved locally in browser storage.'}
                    </span>
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.2rem', marginTop: '0.8rem' }}>
                  <h4 style={{ color: '#fff', marginBottom: '0.5rem' }}>System Sync Diagnostic</h4>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem', backgroundColor: '#192b26', borderRadius: '0.4rem', fontSize: '0.85rem' }}>
                    <span style={{ color: '#9ca3af' }}>FastAPI API Service Host:</span>
                    <span style={{ fontWeight: 600 }}>{API_BASE_URL}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

    </div>
  );
}
