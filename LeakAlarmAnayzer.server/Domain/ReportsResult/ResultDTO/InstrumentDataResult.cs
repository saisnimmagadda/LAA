using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultDTO
{
	public sealed record InstrumentDataResult(
	  string Instrument,
	string? CsvPath,
	List<Dictionary<string, string>> Rows
   );
}
