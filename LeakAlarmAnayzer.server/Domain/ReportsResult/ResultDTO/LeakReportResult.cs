using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultDTO
{
	public sealed class LeakReportResult
	{
		public string ResultJsonPath { get; init; } = "";
		public string LeakResult { get; init; } = "";
		public string LeakInfo { get; init; } = "";
		public string LDSystemServers { get; init; } = "";
		public string LDSystemInstallationDrive { get; init; } = "";

		public List<SeriesDto> LdpSeries { get; init; } = new();
		public List<LeakInfoCellDto> LeakInfoTable { get; init; } = new();
		public List<CausalityRowDto> CausalityTable { get; init; } = new();
        public List<AffectedInstrumentsDetailsTable> EffectedInstrumentTable { get; init; } = new();
        public List<LeakResultTable> LeakResultTable { get; init; } = new();
		public List<OperationsTrends> OperationalTrends { get; init; } = new();

		public List<NotGoodQualityInfo> NotGoodQualityInfos { get; init; } = new();
		public List<OperationsInstruments> OperationsEffectedInstruments {  get; init; } = new();
        // Parsed CSV data
        public List<SeriesDto> ExternalSeries { get; init; } = new();
		public List<SeriesDto> PressureSeries { get; init; } = new();
		public List<SeriesDto> OtherSeries { get; init; } = new();
		public List<SeriesDto> EffectedQualitySeries { get; init; } = new(); // ^Quality.csv
		public List<SeriesDto> SupplyDeliverySeries { get; init; } = new();
		public List<string> LeakDetectionParameters { get; init; } = new(); // Formatted as "PARAMETER_NAME:VALUE&INDEX"
		public bool DebugMode	{ get; set; } = false;
	
	}

}
