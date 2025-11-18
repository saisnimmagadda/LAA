using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.PR
{
    public class PressureRocDetectionConfiguration
    {
        /// Sampling interval (seconds)
        public int SampleIntervalSeconds { get; init; }

        // Windows (seconds)
        public int StartWindowSeconds { get; init; }    // 1 minute
        public int EndWindowSeconds { get; init; }     // 2 minutes

        // Threshold parameters
        public double RelativeStartThreshold { get; init; }    // 3%
        public double RelativeEndThreshold { get; init; }     // 1.5% (hysteresis)
        public double AbsoluteMinDeviation { get; init; }       // minimum absolute deviation 0.5

        public double KSigmaStart { get; init; }   //2
        public double KSigmaEnd { get; init; }   //2
        // Derived properties (samples)
        public int StartWindowSamples => StartWindowSeconds / SampleIntervalSeconds;
        public int EndWindowSamples => EndWindowSeconds / SampleIntervalSeconds;



    }
}
