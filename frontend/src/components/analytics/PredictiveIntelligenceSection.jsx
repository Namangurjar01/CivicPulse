/**
 * CivicPulse - Machine Learning & Predictive Intelligence Section (Part 17).
 *
 * Provides municipal administrators with interactive AI-powered insights:
 * 1. Time-Series Complaint Volume Forecast (Plotly chart with confidence bounds).
 * 2. Real-Time NLP Category Classifier (Interactive text classification simulator).
 * 3. Resolution Turnaround Duration Estimator (Multi-feature regression simulation).
 * 4. Ward-Level Recurring Failure Risk Rankings.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { predictionService } from '../../services/predictionService';
import PlotlyChart from '../charts/PlotlyChart';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Alert,
  Icon,
  Spinner,
} from '../common';

const RISK_BADGES = {
  HIGH: 'danger',
  MODERATE: 'warning',
  LOW: 'success',
};

const CATEGORY_OPTIONS = [
  { value: 'Pothole', label: 'Pothole & Damaged Road' },
  { value: 'Garbage', label: 'Garbage Overflow' },
  { value: 'Broken Streetlight', label: 'Broken Streetlight' },
  { value: 'Water Leakage', label: 'Water Leakage' },
  { value: 'Drainage', label: 'Drainage & Sewage' },
  { value: 'Other', label: 'Other Municipal Issues' },
];

const PRIORITY_OPTIONS = [
  { value: 'CRITICAL', label: '🚨 Critical Priority (Emergency)' },
  { value: 'HIGH', label: '⚠️ High Priority' },
  { value: 'MEDIUM', label: 'Medium Priority (Standard)' },
  { value: 'LOW', label: 'Low Priority (Routine)' },
];

const WARD_OPTIONS = [
  { value: '12', label: 'Ward 12 - TT Nagar / New Market' },
  { value: '23', label: 'Ward 23 - Arera Colony / Habibganj' },
  { value: '45', label: 'Ward 45 - MP Nagar Zone 1 & 2' },
  { value: '31', label: 'Ward 31 - Kolar Road / Sarvdharm' },
  { value: '54', label: 'Ward 54 - Shahpura / Gulmohar' },
  { value: '7', label: 'Ward 7 - Old City / Royal Market' },
  { value: '62', label: 'Ward 62 - BHEL / Govindpura' },
];

export function PredictiveIntelligenceSection({ token }) {
  // Navigation Sub-Tab
  const [activeTab, setActiveTab] = useState('forecast'); // 'forecast' | 'nlp' | 'resolution' | 'risk'

  // Dashboard Telemetry
  const [dashboardData, setDashboardData] = useState(null);
  const [horizonDays, setHorizonDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // NLP Interactive Simulator
  const [nlpTitle, setNlpTitle] = useState('Clogged sewer causing water to overflow into street');
  const [nlpDescription, setNlpDescription] = useState('Heavy dirty sewage water overflowing from open manhole near market entrance, blocking traffic and bad odor.');
  const [nlpResult, setNlpResult] = useState(null);
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpError, setNlpError] = useState(null);

  // Resolution Time Estimator Simulator
  const [simCategory, setSimCategory] = useState('Pothole');
  const [simWard, setSimWard] = useState('12');
  const [simPriority, setSimPriority] = useState('HIGH');
  const [simUrgency, setSimUrgency] = useState(70);
  const [resEstimate, setResEstimate] = useState(null);
  const [resLoading, setResLoading] = useState(false);
  const [resError, setResError] = useState(null);

  // Load Dashboard Data
  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await predictionService.getDashboard(horizonDays, token);
      setDashboardData(data);
    } catch (err) {
      console.error('Failed to load predictive dashboard:', err);
      setError(err.message || 'Error executing ML models.');
    } finally {
      setLoading(false);
    }
  }, [token, horizonDays]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Run NLP Classification
  const handleRunNlp = async (e) => {
    if (e) e.preventDefault();
    if (!nlpTitle.trim()) return;
    setNlpLoading(true);
    setNlpError(null);
    try {
      const result = await predictionService.predictCategory(nlpTitle, nlpDescription, token);
      setNlpResult(result);
    } catch (err) {
      setNlpError(err.message || 'NLP classification failed.');
    } finally {
      setNlpLoading(false);
    }
  };

  // Run Resolution Turnaround Estimation
  const handleEstimateResolution = async (e) => {
    if (e) e.preventDefault();
    setResLoading(true);
    setResError(null);
    try {
      const result = await predictionService.predictResolutionTime(
        {
          category: simCategory,
          ward_number: parseInt(simWard, 10),
          urgency_score: parseFloat(simUrgency),
          priority: simPriority,
        },
        token
      );
      setResEstimate(result);
    } catch (err) {
      setResError(err.message || 'Resolution estimation failed.');
    } finally {
      setResLoading(false);
    }
  };

  // Initial runs for interactive simulators
  useEffect(() => {
    if (token) {
      handleRunNlp();
      handleEstimateResolution();
    }
  }, [token]);

  // Forecast Plotly Data
  const forecast = dashboardData?.forecast;
  const histPoints = forecast?.historical_points || [];
  const projPoints = forecast?.forecast_points || [];

  const histDates = histPoints.map((p) => p.date);
  const histVols = histPoints.map((p) => p.volume);

  const projDates = projPoints.map((p) => p.date);
  const projVols = projPoints.map((p) => p.volume);
  const projLower = projPoints.map((p) => p.lower_bound);
  const projUpper = projPoints.map((p) => p.upper_bound);

  const forecastChartData = [
    // Historical Actual Volume
    {
      x: histDates,
      y: histVols,
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Historical Volume (Actual)',
      line: { color: '#0f172a', width: 2.5 },
      marker: { size: 6, color: '#0f172a' },
    },
    // Projected Volume
    {
      x: projDates,
      y: projVols,
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Projected Volume (Ridge Forecast)',
      line: { color: '#0d9488', width: 2.5, dash: 'dash' },
      marker: { size: 6, color: '#0d9488' },
    },
    // Upper Confidence Bound
    {
      x: projDates,
      y: projUpper,
      type: 'scatter',
      mode: 'lines',
      name: 'Upper Bound (90% Confidence)',
      line: { color: 'transparent' },
      showlegend: false,
    },
    // Lower Confidence Bound (Filled)
    {
      x: projDates,
      y: projLower,
      type: 'scatter',
      mode: 'lines',
      fill: 'tonexty',
      fillcolor: 'rgba(13, 148, 136, 0.15)',
      name: '90% Confidence Interval',
      line: { color: 'transparent' },
    },
  ];

  const forecastChartLayout = {
    title: {
      text: `Complaint Inflow Volume Forecast (${horizonDays}-Day Horizon)`,
      font: { size: 14, weight: 700 },
    },
    xaxis: { title: 'Date (Calendar Timeline)', gridcolor: '#f1f5f9' },
    yaxis: { title: 'Projected Complaints / Day', gridcolor: '#f1f5f9', rangemode: 'tozero' },
    legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' },
    margin: { t: 50, r: 20, b: 60, l: 40 },
  };

  const recurringRisks = dashboardData?.recurring_risks?.items || [];

  return (
    <div style={{ marginTop: '2.5rem' }}>
      {/* -------------------------------------------------------------
          1. HEADER & PREDICTIVE TELEMETRY
          ------------------------------------------------------------- */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
          <span
            style={{
              backgroundColor: 'rgba(13, 148, 136, 0.12)',
              color: '#0d9488',
              fontSize: '0.75rem',
              fontWeight: 800,
              padding: '0.2rem 0.6rem',
              borderRadius: '4px',
            }}
          >
            SCIKIT-LEARN ML MODELS & NLP PIPELINES
          </span>
          <span style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
            Part 17 Machine Learning Engine
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
              Machine Learning & Predictive Intelligence
            </h2>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.9rem', margin: '0.25rem 0 0 0' }}>
              Time-series workload forecasting, NLP-driven grievance classification, turnaround duration estimation, and spatial recurrence risk.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--color-slate-600)' }}>Forecast Window:</span>
            <select
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              style={{
                padding: '0.35rem 0.6rem',
                borderRadius: '4px',
                border: '1px solid var(--color-slate-300)',
                fontSize: '0.82rem',
                backgroundColor: '#ffffff',
              }}
            >
              <option value={7}>7 Days (Short Horizon)</option>
              <option value={14}>14 Days (Standard Two-Week)</option>
              <option value={30}>30 Days (Monthly Outlook)</option>
            </select>
            <Button size="sm" variant="outline" onClick={loadDashboard}>
              <Icon name="refresh" size={14} />
              <span>Retrain / Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="ML Pipeline Error" style={{ marginBottom: '1.25rem' }}>
          {error}
        </Alert>
      )}

      {/* -------------------------------------------------------------
          2. PREDICTIVE TELEMETRY CARDS
          ------------------------------------------------------------- */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        {/* Forecasted Volume */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderLeft: '4px solid #0d9488' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0d9488' }}>
              {horizonDays}-Day Projected Volume
            </span>
            <span style={{ fontSize: '1.2rem' }}>📈</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem' }}>
            {forecast?.total_projected_volume ?? 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            ~{forecast?.average_daily_projected ?? 0} complaints / day expected
          </div>
        </Card>

        {/* Trend Momentum */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-500)' }}>
              Forecast Trend Momentum
            </span>
            <span style={{ fontSize: '1.2rem' }}>
              {forecast?.trend_direction === 'INCREASING' ? '🔥' : forecast?.trend_direction === 'DECREASING' ? '📉' : '⚖️'}
            </span>
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem' }}>
            {forecast?.trend_direction ?? 'STABLE'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            Linear slope trajectory
          </div>
        </Card>

        {/* High Risk Recurring Wards */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderLeft: '4px solid #f97316' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ea580c' }}>
              High Recurrence Risk Wards
            </span>
            <span style={{ fontSize: '1.2rem' }}>⚠️</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#ea580c', marginTop: '0.35rem' }}>
            {dashboardData?.recurring_risks?.high_risk_wards_count ?? 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            Wards requiring preventive maintenance
          </div>
        </Card>

        {/* Model Engine Status */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-500)' }}>
              Active ML Architecture
            </span>
            <span style={{ fontSize: '1.2rem' }}>🤖</span>
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem' }}>
            Scikit-Learn 1.9.1
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            Ridge + TF-IDF + RandomForest
          </div>
        </Card>
      </div>

      {/* -------------------------------------------------------------
          3. CAPABILITY TAB CONTROLS
          ------------------------------------------------------------- */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          marginBottom: '1.25rem',
          borderBottom: '2px solid var(--color-slate-200)',
          paddingBottom: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <Button
          size="sm"
          variant={activeTab === 'forecast' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('forecast')}
        >
          <span>📈 Workload Inflow Forecasting</span>
        </Button>

        <Button
          size="sm"
          variant={activeTab === 'nlp' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('nlp')}
        >
          <span>🧠 NLP Category Classification</span>
        </Button>

        <Button
          size="sm"
          variant={activeTab === 'resolution' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('resolution')}
        >
          <span>⏱️ Resolution Turnaround Estimator</span>
        </Button>

        <Button
          size="sm"
          variant={activeTab === 'risk' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('risk')}
        >
          <span>⚠️ Ward Recurring Failure Risk</span>
        </Button>
      </div>

      {/* -------------------------------------------------------------
          4. TAB 1: VOLUME FORECASTING PLOTLY VISUALIZATION
          ------------------------------------------------------------- */}
      {activeTab === 'forecast' && (
        <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
              <Spinner size="lg" />
            </div>
          ) : (
            <div>
              <PlotlyChart
                data={forecastChartData}
                layout={forecastChartLayout}
                style={{ minHeight: '400px' }}
              />
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  backgroundColor: 'var(--color-slate-50)',
                  borderRadius: '6px',
                  border: '1px solid var(--color-slate-200)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <strong>Model Algorithm:</strong> {forecast?.model_algorithm}<br/>
                  <span style={{ color: 'var(--color-slate-600)' }}>
                    Projects future trends factoring in temporal time steps and day-of-week demand patterns with 90% confidence bands.
                  </span>
                </div>
                <Badge variant="teal">Model Fitted on Live Database</Badge>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* -------------------------------------------------------------
          5. TAB 2: NLP CATEGORY CLASSIFIER SIMULATOR
          ------------------------------------------------------------- */}
      {activeTab === 'nlp' && (
        <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
              Natural Language Category Classification Engine
            </h3>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.85rem', margin: '0.25rem 0 0 0' }}>
              Simulate real-time TF-IDF feature extraction and Logistic Regression classification for citizen-reported problem text.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Input Form */}
            <form onSubmit={handleRunNlp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                  Complaint Title
                </label>
                <Input
                  value={nlpTitle}
                  onChange={(e) => setNlpTitle(e.target.value)}
                  placeholder="e.g., Pothole on main road causing accidents"
                  fullWidth
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                  Detailed Grievance Description
                </label>
                <textarea
                  rows={4}
                  value={nlpDescription}
                  onChange={(e) => setNlpDescription(e.target.value)}
                  placeholder="Describe the municipal problem..."
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    borderRadius: '6px',
                    border: '1px solid var(--color-slate-300)',
                    fontFamily: 'inherit',
                    fontSize: '0.85rem',
                  }}
                />
              </div>

              <Button type="submit" variant="primary" loading={nlpLoading} style={{ alignSelf: 'flex-start' }}>
                <Icon name="pulse" size={14} />
                <span>Classify Problem Category</span>
              </Button>
            </form>

            {/* Prediction Output */}
            <div
              style={{
                backgroundColor: 'var(--color-slate-50)',
                border: '1px solid var(--color-slate-200)',
                borderRadius: '8px',
                padding: '1.25rem',
              }}
            >
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 0.75rem 0', color: 'var(--color-slate-900)' }}>
                Classification Output
              </h4>

              {nlpLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <Spinner size="md" />
                </div>
              ) : nlpResult ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>Predicted Category</span>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-teal-700)' }}>
                        {nlpResult.predicted_category}
                      </div>
                    </div>
                    <Badge variant="teal" size="md">
                      {(nlpResult.confidence * 100).toFixed(0)}% Confidence
                    </Badge>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-slate-600)', marginBottom: '0.4rem' }}>
                      Category Probability Distribution:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {nlpResult.all_probabilities.map((p) => (
                        <div key={p.category} style={{ fontSize: '0.75rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                            <span>{p.category}</span>
                            <strong>{(p.probability * 100).toFixed(1)}%</strong>
                          </div>
                          <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${p.probability * 100}%`,
                                height: '100%',
                                backgroundColor: p.category === nlpResult.predicted_category ? '#0d9488' : '#94a3b8',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem' }}>
                    <strong>Model:</strong> {nlpResult.model_algorithm}<br/>
                    {nlpResult.top_keywords?.length > 0 && (
                      <span><strong>Key Triggers:</strong> {nlpResult.top_keywords.join(', ')}</span>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
                  Submit the form to generate model prediction.
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* -------------------------------------------------------------
          6. TAB 3: RESOLUTION TURNAROUND ESTIMATOR
          ------------------------------------------------------------- */}
      {activeTab === 'resolution' && (
        <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
              Resolution Turnaround Duration Estimator
            </h3>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.85rem', margin: '0.25rem 0 0 0' }}>
              Estimates expected work order completion hours based on problem domain, municipal ward capacity, and urgency priority escalation.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Simulation Controls */}
            <form onSubmit={handleEstimateResolution} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                  Problem Domain
                </label>
                <Select
                  options={CATEGORY_OPTIONS}
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value)}
                  fullWidth
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                  Bhopal Municipal Ward
                </label>
                <Select
                  options={WARD_OPTIONS}
                  value={simWard}
                  onChange={(e) => setSimWard(e.target.value)}
                  fullWidth
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)', marginBottom: '0.35rem' }}>
                  Priority Tier
                </label>
                <Select
                  options={PRIORITY_OPTIONS}
                  value={simPriority}
                  onChange={(e) => setSimPriority(e.target.value)}
                  fullWidth
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-slate-700)' }}>
                    Urgency Score: <strong>{simUrgency} / 100</strong>
                  </label>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={simUrgency}
                  onChange={(e) => setSimUrgency(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <Button type="submit" variant="primary" loading={resLoading} style={{ alignSelf: 'flex-start' }}>
                <Icon name="check" size={14} />
                <span>Calculate Estimated Turnaround</span>
              </Button>
            </form>

            {/* Simulation Output */}
            <div
              style={{
                backgroundColor: 'var(--color-slate-50)',
                border: '1px solid var(--color-slate-200)',
                borderRadius: '8px',
                padding: '1.25rem',
              }}
            >
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 0.75rem 0', color: 'var(--color-slate-900)' }}>
                Turnaround Prediction
              </h4>

              {resLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                  <Spinner size="md" />
                </div>
              ) : resEstimate ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-slate-500)' }}>Predicted Resolution Duration</span>
                      <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
                        {resEstimate.predicted_hours} hours
                      </div>
                      <span style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)' }}>
                        (~{resEstimate.predicted_days} days)
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>Confidence Range</span>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-teal-700)' }}>
                        {resEstimate.confidence_min_hours}h - {resEstimate.confidence_max_hours}h
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-slate-700)', marginBottom: '0.4rem' }}>
                      Influencing Operational Factors:
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.78rem', color: 'var(--color-slate-600)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      {resEstimate.influencing_factors.map((fac, idx) => (
                        <li key={idx}>{fac}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem' }}>
                    <strong>Model:</strong> {resEstimate.model_algorithm}
                  </div>
                </div>
              ) : (
                <div style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
                  Adjust parameters to view turnaround prediction.
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* -------------------------------------------------------------
          7. TAB 4: WARD RECURRING ISSUE RISK RANKINGS
          ------------------------------------------------------------- */}
      {activeTab === 'risk' && (
        <Card variant="bordered" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
              Ward-Level Recurring Failure Risk Assessment
            </h3>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
              Multi-factor risk model estimating the likelihood of repeated infrastructure breakdowns across Bhopal based on backlog and historical recurrence.
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="cp-table" style={{ width: '100%', fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Ward Name</th>
                  <th>Risk Score (0-100)</th>
                  <th>Risk Level</th>
                  <th>Recurrence Likelihood</th>
                  <th>Primary Vulnerability</th>
                  <th>Unresolved Backlog</th>
                  <th>Risk Factors</th>
                </tr>
              </thead>
              <tbody>
                {recurringRisks.map((w) => (
                  <tr key={w.ward_number}>
                    <td style={{ fontWeight: 700, color: 'var(--color-slate-900)' }}>
                      {w.ward_name}
                    </td>
                    <td>
                      <strong style={{ fontSize: '0.95rem' }}>{w.risk_score}</strong>
                    </td>
                    <td>
                      <Badge variant={RISK_BADGES[w.risk_level] || 'neutral'} size="sm">
                        {w.risk_level}
                      </Badge>
                    </td>
                    <td style={{ fontWeight: 700, color: w.risk_level === 'HIGH' ? '#dc2626' : '#0f172a' }}>
                      {(w.recurrence_probability * 100).toFixed(0)}%
                    </td>
                    <td>{w.primary_risk_category}</td>
                    <td style={{ color: w.unresolved_backlog > 0 ? '#b91c1c' : '#047857', fontWeight: 700 }}>
                      {w.unresolved_backlog}
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--color-slate-600)', maxWidth: '240px' }}>
                      {w.risk_factors.join('; ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default PredictiveIntelligenceSection;
