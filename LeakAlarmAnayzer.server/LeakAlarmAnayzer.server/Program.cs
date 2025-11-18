using AutoMapper;
using Data;
using Data.Repositories;
using Data.Repositories.Contracts;
using LeakAlarmAnalyzer.server.Interfaces;
using LeakAlarmAnalyzer.server.Interfaces.Implementations;
using LeakAlarmAnayzer.server.AutoMapping;
using Microsoft.EntityFrameworkCore;
using Services;
using Services.AnalysisAlgorithms;
using Services.AnalysisAlgorithms.FB;
using Services.AnalysisAlgorithms.PR;
using Services.Contracts;
using Services.Manage;
using Services.Manage.NewDataExtractor;
var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();


//services
builder.Services.AddScoped<IDataLoadingService, DataLoadingService>();
builder.Services.AddScoped<ILeakAlarmsRepository, LeakAlarmsRepository>();
builder.Services.AddScoped<ILeakAlarmsService, LeakAlarmsService>();
builder.Services.AddScoped<IInputDataRepository, InputDataRepository>();
builder.Services.AddScoped<IPrimaryCauseAnalysisService, PrimaryCauseAnalysisService>();
builder.Services.AddScoped<IFBAnalysisService, FBAnalysisService>();
builder.Services.AddScoped<IPRAnalysisService, PRAnalysisService>();
builder.Services.AddScoped<IBothAnalysisService, BothAnalysisService>();
builder.Services.AddScoped<ILeakReportService, LeakReportService>();




builder.Services.AddSingleton<LdTrendsBatchFileManager>();
builder.Services.AddSingleton<BatFileCreator>();
builder.Services.AddSingleton<LdModel>();
builder.Services.AddSingleton<BatFileExecutor>();
builder.Services.AddSingleton<StartUpsAndShutDownsAnalysis>();
builder.Services.AddSingleton<MilePosts>();
builder.Services.AddSingleton<QualityAndValueAnalysis>();
builder.Services.AddSingleton<RateOfChanges>();
builder.Services.AddSingleton<CommonOperations>();
builder.Services.AddSingleton<VbsStartUpShutDowns>();
builder.Services.AddSingleton<MeterSwitchOverAnalysis>();
builder.Services.AddSingleton<OperationalResultsInCsv>();
builder.Services.AddSingleton<AdvancedQualityAnalysis>();
builder.Services.AddSingleton<FlowMetersIsolationByValves>();
builder.Services.AddSingleton<DetailedOperationalAnalysis>();
builder.Services.AddSingleton<DynamicCorrelation>();
builder.Services.AddSingleton<FbReportTables>();
builder.Services.AddSingleton<ScrapperDetectionNew>();
builder.Services.AddSingleton<PumpOrValveStateDetection>();
builder.Services.AddSingleton<GetTransients>();
builder.Services.AddSingleton<DeviceStateTogglingNew>();
builder.Services.AddSingleton<OperationalTypes>();
builder.Services.AddSingleton<PRDynamicCorrelation>();
builder.Services.AddSingleton<OperationsCorrelation>();
builder.Services.AddSingleton<PRReportTables>();
builder.Services.AddSingleton<FlowBehaviour>();

builder.Services.AddSingleton<FlowBehaviours>();
builder.Services.AddSingleton<ThresholdCalculator>();
builder.Services.AddSingleton<PressureBehaviours>();





//dbcontext 
string drive = builder.Configuration["LDSystemInstallationDrive"]!;
string connectionStringSqlite = string.Format(builder.Configuration.GetConnectionString("DefaultConnection")!, drive);
builder.Services.AddDbContext<LeakAlarmsDbContext>(options =>
    options.UseSqlite(connectionStringSqlite));


//AutoMapping
var mapperConfig = new MapperConfiguration(cfg =>
{
    cfg.AddProfile<MappingProfile>(); // Register your profile(s)
});

IMapper mapper = mapperConfig.CreateMapper();
builder.Services.AddSingleton(mapper);



builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll",
        builder =>
        {
            builder.AllowAnyOrigin()
                   .AllowAnyHeader()
                   .AllowAnyMethod();
        });
});


var app = builder.Build();


//Cors 
app.UseCors("AllowAll");
app.UseDefaultFiles();
app.UseStaticFiles();


// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
app.UseSwagger();
app.UseSwaggerUI();
app.UseHttpsRedirection();

app.UseAuthorization();

app.MapControllers();

await app.RunAsync();
