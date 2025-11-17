using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface IInputDataService
    {
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadLDData(List<string> instruments, List<string> csvFiles);
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadInstrumentsData(List<string> instruments, List<string> csvFiles);
        public Dictionary<string, List<(DateTime Time, int quality)>> LoadInstrumentsQuality(List<string> instruments, List<string> csvFiles);
    }
}
