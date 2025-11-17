using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public record FileLeaf(
		string key,
		string file,
		string? tag,
		int count,
		DateTime? updatedAtUtc,
		string baseName,
		string tail    // the detected tail token (e.g., "Value", "Quality", "FlowBalance-VOL", etc.)
	);
}
