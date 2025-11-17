using Data.Repositories.Contracts;
using Services.Contracts;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services
{
    public class InputDataService :IInputDataService
    {
        private readonly IInputDataRepository _inputDataRepository;
        public InputDataService(IInputDataRepository inputDataRepository) 
        {
            _inputDataRepository = inputDataRepository;
        }
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadLDData(List<string> instruments, List<string> csvFiles)
        {
            return _inputDataRepository.LoadLDData(instruments, csvFiles);
        }
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadInstrumentsData(List<string> instruments, List<string> csvFiles)
        {
            return _inputDataRepository.LoadInstrumentsData(instruments, csvFiles);
        }
        public Dictionary<string, List<(DateTime Time, int quality)>> LoadInstrumentsQuality(List<string> instruments, List<string> csvFiles)
        {
            return _inputDataRepository.LoadInstrumentsQuality(instruments, csvFiles);
        }

    }
}
