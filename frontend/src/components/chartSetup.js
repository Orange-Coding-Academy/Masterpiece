// Chart.js needs to know which chart parts we use. We do this one time here,
// and every page that has a chart imports this file.
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'

Chart.register(ArcElement, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip, Legend)

// The same look for all charts.
Chart.defaults.font.family = "'Inter', system-ui, sans-serif"
Chart.defaults.font.size = 12
Chart.defaults.color = '#60667A'
Chart.defaults.maintainAspectRatio = false
Chart.defaults.plugins.legend.labels.usePointStyle = true
Chart.defaults.plugins.legend.labels.boxWidth = 8
Chart.defaults.plugins.tooltip.backgroundColor = '#060C20'
Chart.defaults.plugins.tooltip.padding = 10

// The colors of TaskBridge.
export const colors = {
  midnight: '#060C20',
  purple: '#8B5CF6',
  lilac: '#D9CCFF',
  lime: '#D7FF64',
  limeDark: '#8DB51C',
  grid: '#EEF0F5',
}

// The usual settings of the x and y lines of a chart.
export const chartAxes = {
  x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
  y: { beginAtZero: true, ticks: { precision: 0 } },
}

// The chart text and lines follow the light / dark theme.
export function applyChartTheme(theme) {
  if (theme === 'dark') {
    Chart.defaults.color = '#A9AFC4'
    Chart.defaults.borderColor = '#262D45'
  } else {
    Chart.defaults.color = '#60667A'
    Chart.defaults.borderColor = '#EEF0F5'
  }
}

applyChartTheme(localStorage.getItem('theme') || 'light')
