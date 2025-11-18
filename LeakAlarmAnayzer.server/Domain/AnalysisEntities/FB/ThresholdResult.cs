using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class ThresholdResult
    {
        /// <summary>
        /// Gets or sets the lower threshold value.
        /// </summary>
        public double LowerThreshold { get; set; }

        /// <summary>
        /// Gets or sets the upper threshold value.
        /// </summary>
        public double UpperThreshold { get; set; }

        /// <summary>
        /// Gets or sets the steady-state true value.
        /// </summary>
        public double SteadyStateTrueValue { get; set; }

        /// <summary>
        /// Gets or sets the average true error percentage.
        /// </summary>
        public double AverageTrueErrorPercentage { get; set; }
    }
}
