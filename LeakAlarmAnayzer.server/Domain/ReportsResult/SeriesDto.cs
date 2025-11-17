using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public sealed class SeriesDto
	{
		public string InstrumentedName { get; set; } = string.Empty;
		public List<ChartPointDto> Points { get; set; } = new();
		public string Name { get; set; }=string.Empty;
	}
}
