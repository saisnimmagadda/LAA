using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public enum TailBucket
	{
		Value,
		Quality,
		Instrument,
		VolumeBalance,     // *-VOL like VolumeBalance-VOL
		ThresholdVolume,   // threshold-vol / thresh-vol
		Other

	}

}
