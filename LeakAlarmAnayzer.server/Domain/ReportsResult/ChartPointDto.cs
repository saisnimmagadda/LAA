using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public sealed class ChartPointDto
	{
		public DateTime Time { get; set; }  // Central time
		public double Value { get; set; }
	}
}
