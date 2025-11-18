using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class FlowRocDetectionConfiguration
    {
        /// <summary>
        /// Gets or sets the time gap between records in minutes (system frequency).
        /// </summary>
        public int TimeGapBetweenRecords { get; set; }

        /// <summary>
        /// Gets or sets the minimum segment duration in minutes.
        /// </summary>
        public int MinimumSegmentDurationMinutes { get; set; }

        /// <summary>
        /// Gets or sets the segment exit window in seconds.
        /// </summary>
        public int SegmentExitWindowSeconds { get; set; }

        /// <summary>
        /// Gets or sets the segment match percentage threshold.
        /// </summary>
        public double SegmentMatchPercentage { get; set; }

        /// <summary>
        /// Gets or sets the number of consecutive samples required for ROC start.
        /// </summary>
        public int ConsecutiveSamplesForROCStart { get; set; }

        /// <summary>
        /// Gets or sets the number of consecutive samples required for ROC end.
        /// </summary>
        public int ConsecutiveSamplesForROCEnd { get; set; }

        /// <summary>
        /// Gets or sets the moving average window in minutes.
        /// </summary>
        public int MovingAverageWindowMinutes { get; set; }

        /// <summary>
        /// Gets or sets the moving average match percentage threshold.
        /// </summary>
        public double MovingAverageMatchPercentage { get; set; }
    }
}
