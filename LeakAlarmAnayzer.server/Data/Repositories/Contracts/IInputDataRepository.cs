using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Data.Repositories.Contracts
{
    public interface IInputDataRepository
    {
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadLDData(List<string> instruments, List<string> csvFiles);
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadInstrumentsData(List<string> instruments, List<string> csvFiles);
        public Dictionary<string, List<(DateTime Time, int quality)>> LoadInstrumentsQuality(List<string> instruments, List<string> csvFiles);

        public  Dictionary<string, List<(DateTime Time, double Value)>> ReadParamSeries(
        string csvPath, List<string> instrumentNames, bool areLdParams, bool areInstruments);
        public Dictionary<string, List<(DateTime Time, int quality)>> ReadParamSeriesQuality(
        string csvPath, List<string> instrumentNames);

    }
}
