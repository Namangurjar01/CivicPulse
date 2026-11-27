/**
 * CivicPulse - Responsive Plotly Chart Component.
 *
 * Wraps plotly.js-dist-min in a robust React lifecycle container with
 * automatic window resize handling, custom theme styling, and clean unmounting.
 */

import React, { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';

export function PlotlyChart({
  data = [],
  layout = {},
  config = {},
  style = {},
  className = '',
  loading = false,
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Default CivicPulse Plotly theme configuration
    const defaultLayout = {
      autosize: true,
      margin: { t: 30, r: 20, b: 40, l: 50 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: {
        family: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        size: 12,
        color: '#475569',
      },
      hoverlabel: {
        bgcolor: '#0f172a',
        font: { color: '#ffffff', size: 12 },
        bordercolor: 'transparent',
      },
      ...layout,
    };

    const defaultConfig = {
      responsive: true,
      displayModeBar: true,
      displaylogo: false,
      modeBarButtonsToRemove: [
        'lasso2d',
        'select2d',
        'sendDataToCloud',
        'hoverClosestCartesian',
        'hoverCompareCartesian',
        'toggleSpikelines',
      ],
      ...config,
    };

    // Render or update plot
    Plotly.react(container, data, defaultLayout, defaultConfig);

    // Responsive resize handler
    const handleResize = () => {
      if (container) {
        Plotly.Plots.resize(container);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (container) {
        Plotly.purge(container);
      }
    };
  }, [data, layout, config]);

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: '320px', ...style }} className={className}>
      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.7)',
            zIndex: 10,
          }}
        >
          <div style={{ color: 'var(--color-teal-600, #0d9488)', fontWeight: 600, fontSize: '0.9rem' }}>
            Updating visualization...
          </div>
        </div>
      )}
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

export default PlotlyChart;
