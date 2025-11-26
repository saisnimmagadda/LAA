using Domain.DTOs;
using Domain.Entities;
using Domain.ReportsResult;
using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface IDataLoadingService
    {
        public AnalyzeRequest GetRequestData(AnalyzeRequestDto requestDto);
        public Task<List<DataTable>> LoadDataTables(string model);
        public ConfigurationData StructuredConfigData(List<DataTable> configData, string vbs, string avgPeriod);
        public Task<GetInstrumentsInfo> GetNetWorkX(List<DataTable> configData, string model, string vbs, List<string> csvFiles);
        public VbsInformation GetVBSInfo(GetInstrumentsInfo networkX, ConfigurationData structuredConfigData, string vbs);

        public string MergeCsvFiles(List<string> csvFilePaths);


        public List<SeriesDto> LoadSupplyDeliverySeriesFromCsv(string filePath);

    }
}
