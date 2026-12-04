<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
</script>

<template>
  <footer class="no-print mt-auto">
    <!-- Upper Deep Forest Green Footer (#31512A) matching smartsipplus.org -->
    <div class="bg-[#31512A] text-[#ABB7A7]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div class="space-y-3">
          <h4 class="font-serif text-lg text-white font-normal">About Smart SIP+ DSS</h4>
          <p class="text-xs sm:text-sm leading-relaxed text-[#ABB7A7]">
            A Decision Support System for optimizing Solar Irrigation Pumps (SIP) and unlocking surplus solar energy
            for productive agricultural machineries across Bangladesh.
          </p>
          <a
            href="https://smartsipplus.org/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-[#FDD062] hover:text-white transition"
          >
            <span>Visit smartsipplus.org</span>
            <ExternalLink class="w-3.5 h-3.5" />
          </a>
        </div>

        <div class="space-y-3">
          <h4 class="font-serif text-lg text-white font-normal">Project Partners</h4>
          <ul class="text-xs sm:text-sm space-y-1.5 text-[#ABB7A7]">
            <li>Bangladesh Agricultural University (BAU)</li>
            <li>Birmingham City University (BCU)</li>
            <li>Bright Green Energy Foundation (BGEF)</li>
            <li>WSUP &amp; Thingitude</li>
          </ul>
        </div>

        <div class="space-y-3">
          <h4 class="font-serif text-lg text-white font-normal">Funding &amp; Scientific Basis</h4>
          <p class="text-xs sm:text-sm leading-relaxed text-[#ABB7A7]">
            Supported by UK Research and Innovation (UKRI) through the Ayrton Challenge Programme
            <span class="text-white font-medium">[Award reference UKRI315]</span>. Powered by FAO-56 Penman-Monteith,
            Open-Meteo climate archive, Bangladesh district groundwater depths, and SREDA solar data.
          </p>
        </div>
      </div>
    </div>

    <!-- Bottom Warm Golden Yellow Copyright Bar (#FDD062) matching smartsipplus.org -->
    <div class="bg-[#FDD062] text-[#31512A]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm font-medium">
        <div>&copy; {{ new Date().getFullYear() }} Smart SIP+ Project — Decision Support System (Bangladesh)</div>
        <div class="text-xs opacity-90">UKRI Ayrton Fund • Award UKRI315</div>
      </div>
    </div>
  </footer>
</template>
