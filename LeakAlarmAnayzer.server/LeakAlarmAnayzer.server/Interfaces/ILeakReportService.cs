using Domain.ReportsResult;
using Domain.ReportsResult.ResultDTO;
using System.Text.Json;

namespace LeakAlarmAnalyzer.server.Interfaces
{
    public interface ILeakReportService
    {
        Task<LeakReportResult> BuildLeakReportAsync(ReportRequestDto q);

        Task<LeakReportResult> BuildLeakReportNewAsync(ReportRequestDto q);

        TreeNode<FilePayload> BuildLeakDetectionParametersTree(string resultFolder, IEnumerable<string>? preferredOrder = null);
        List<string> ReadStringArray(JsonElement root, string prop);
        string Normalize(string s);
        bool TryParseInstrumentCsv(string path, out string instrument, out string measure);
        InstrumentDataResult ToData(string instrument, Dictionary<string, string> index);

    }
}
