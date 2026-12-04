<script setup lang="ts">
import { computed } from 'vue'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  type ChartData,
  type ChartOptions
} from 'chart.js'

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale)

const props = withDefaults(
  defineProps<{
    chartData: ChartData<'bar'>
    yAxisTitle?: string
    stacked?: boolean
    heightClass?: string
  }>(),
  {
    yAxisTitle: '',
    stacked: false,
    heightClass: 'h-72 sm:h-80'
  }
)

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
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
        font: {
          family: 'Roboto, sans-serif',
          size: 12,
          weight: 500
        }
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
      stacked: props.stacked,
      grid: {
        display: false
      },
      ticks: {
        color: '#54595F',
        font: { family: 'Roboto, sans-serif', size: 11 }
      }
    },
    y: {
      stacked: props.stacked,
      beginAtZero: true,
      title: {
        display: Boolean(props.yAxisTitle),
        text: props.yAxisTitle,
        color: '#31512A',
        font: { family: 'Roboto, sans-serif', size: 11, weight: 600 }
      },
      grid: {
        color: '#ECEAE3'
      },
      ticks: {
        color: '#54595F',
        font: { family: 'Roboto, sans-serif', size: 11 }
      }
    }
  }
}))
</script>

<template>
  <div :class="heightClass" class="w-full relative">
    <Bar :data="chartData" :options="chartOptions" />
  </div>
</template>
