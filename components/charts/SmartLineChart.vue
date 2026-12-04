<script setup lang="ts">
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
  Filler,
  CategoryScale,
  LinearScale,
  type ChartData,
  type ChartOptions
} from 'chart.js'

ChartJS.register(Title, Tooltip, Legend, LineElement, PointElement, Filler, CategoryScale, LinearScale)

const props = withDefaults(
  defineProps<{
    chartData: ChartData<'line'>
    yAxisTitle?: string
    heightClass?: string
  }>(),
  {
    yAxisTitle: '',
    heightClass: 'h-72 sm:h-80'
  }
)

const chartOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index',
    intersect: false
  },
  plugins: {
    legend: {
      position: 'top',
      labels: {
        usePointStyle: true,
        boxWidth: 8,
        padding: 14,
        color: '#31512A',
        font: { family: 'Roboto, sans-serif', size: 12, weight: 500 }
      }
    },
    tooltip: {
      backgroundColor: '#31512A',
      titleColor: '#FDD062',
      bodyColor: '#FFFFFF',
      padding: 10,
      cornerRadius: 6
    }
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: '#54595F', font: { family: 'Roboto, sans-serif', size: 11 } }
    },
    y: {
      beginAtZero: true,
      title: {
        display: Boolean(props.yAxisTitle),
        text: props.yAxisTitle,
        color: '#31512A',
        font: { family: 'Roboto, sans-serif', size: 11, weight: 600 }
      },
      grid: { color: '#ECEAE3' },
      ticks: { color: '#54595F', font: { family: 'Roboto, sans-serif', size: 11 } }
    }
  }
}))
</script>

<template>
  <div :class="heightClass" class="w-full relative">
    <Line :data="chartData" :options="chartOptions" />
  </div>
</template>
