export interface LeakIncident {
    Id: number;
    model: string;
    vbs: string;
    vbsAvgPeriod: string;
    leakSize: string;
    leakDistance: string;
    leakLeg: string;
    leakStartTime: Date;
    leakEndTime: Date ;
    isAnalyzed: number;
}

export interface SortConfig {
    orderBy: keyof LeakIncident;
    order: 'asc' | 'desc';
}

export interface PaginationConfig {
    page: number;
    rowsPerPage: number;
}

export interface AnalysisResponse {
    success: boolean;
    debugMode?: boolean;
    DebugMode?: boolean;
    ldLocalTimes: string[];
    ldData: { [key: string]: number[] };
    instrumentsLocalTimes: string[];
    instrumentsData: { [key: string]: number[] };
    causesInfo: { [key: string]: { [key: string]: string } };
}

export interface AnalysisRequest {
    Id: number;
    model: string;
    vbs: string;
    avgPeriod: string;
    leakLeg: string;
    startTime: Date;
}

// Backend response interface based on AlarmReportController.cs
export interface BackendReportResponse {
    ldSystemServers?: string;
    ldSystemInstallationDrive?: string;
    model: string;
    debugMode?: boolean;
    DebugMode?: boolean;
    startStamp: string;
    folder: string;
    seriesCount: number;
    seriesMeta: Array<{
        key: string;
        file: string;
        tag: string | null;
        count: number;
    }>;
    nearestIndex: number | null;
    points: Array<{
        t: string;
        [key: string]: any;
    }>;
    groupedSeries?: {
        [groupName: string]: Array<{
            Key: string;
            File: string;
            Tag?: string;
            Points: Array<{
                t: string;
                y: number;
                fileName: string;
            }>;
        }>;
    };
    leakInfo?: string;
    leakResult?: string;
    causalityTable?: Array<{
        operationId: number;
        eventType: string;
        eventMilePost: number;
        waveSpeed: number;
        lk: number;
        propagation__sec__: number | null;
        memory_Time__sec__: number | null;
        dialatedWindowStartTime: string;
        dialatedWindowEndTime: string;
        overlap: number;
        impactEndTime: string;
        magnitude: number;
        normalize: number;
        causalityScore: number;
    }>;

    effectedInstrumentTable?: Array<{
        operationId?: number;
        OperationId?: number;
        operationType: string;
        OperationType?: string;
        deviceName: string[];
        DeviceName?: string[];
        startTime: string;
        StartTime?: string;
        endTime: string;
        EndTime?: string;
    }>;
    leakResultTable?: Array<{
        primaryCause: string;
        operationId: number;
        operationType: string;
        operationDuration: string;
        effectedFlowMeters: string[];
    }>;
    series?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    ldpSeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    externalSeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    supplyDeliverySeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    pressureSeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    otherSeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    effectedQualitySeries?: Array<{
        instrumentedName: string;
        name: string;
        points: Array<{
            time: string;
            value: number;
        }>;
    }>;
    leakInfoTable?: Array<{
        [key: string]: string;
    }>;
    operationalTrends?: OperationalTrend[];
    OperationalTrends?: OperationalTrend[];
    notGoodQualityInfos?: NotGoodQualityInfo[];
    NotGoodQualityInfos?: NotGoodQualityInfo[];
    OperationsEffectedInstruments?: OperationsInstruments[];
    operationsEffectedInstruments?: OperationsInstruments[];
} 

export interface OperationalTrend {
    OperationName?: string;
    operationName?: string;
    StartTime?: string | Date;
    startTime?: string | Date;
    EndTime?: string | Date;
    endTime?: string | Date;
    InstrumentsInvolved?: string[];
    instrumentsInvolved?: string[];
}

export interface NotGoodQualityInfo {
    InstrumentName?: string;
    instrumentName?: string;
    Quality?: string;
    quality?: string;
    StartTime?: string | Date;
    startTime?: string | Date;
    EndTime?: string | Date;
    endTime?: string | Date;
}

export interface OperationsInstruments {
    Id?: number;
    id?: number;
    Instruments?: string[];
    instruments?: string[];
}