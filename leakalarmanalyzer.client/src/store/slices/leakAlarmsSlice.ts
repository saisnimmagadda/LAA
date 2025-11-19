import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../index.ts';
import type { CsvQuery, TrendsResponse } from '../../types/index';
import axios from 'axios';

export interface LeakIncident {
	Id: number;
	model: string;
	vbs: string;
	vbsAvgPeriod: string;
	leakSize: string;
	leakDistance: string;
	leakLeg: string;
	leakStartTime: string;
	leakEndTime: string | null;
	isAnalyzed: number | boolean;
}

export interface AnalysisRequest {
	id: number;
	model: string;
	vbs: string;
	vbsAvgPeriod: string;  // Changed from AvgPeriod to match frontend naming
	leakSize: string;
	leakLeg: string;
	StartTime: Date; 
	EndTime: Date | null;
	leakDistance?: string;
}

export interface ReportRequest {
	id: number;
	model: string;
	vbs: string;
	vbsAvgPeriod: string;  // Changed from AvgPeriod to match frontend naming
	leakSize: string;
	leakLeg: string;
	StartTime: Date; 
	EndTime: Date | null;
	leakDistance?: string;
}

export interface DragDropRequest {
	id: number;
	model: string;
	vbs: string;
	vbsAvgPeriod: string;
	leakSize: string;
	leakDistance: string;
	leakLeg: string;
	StartTime: Date;
	EndTime: Date;
	instrumentedName: string;
}

export interface SeriesDto {
	name: string;
	points: Array<{
		time: string;
		value: number;
	}>;
}

export interface DragDropResponse {
	folder: string;
	series: SeriesDto[];
}

export interface DebugFileResultDto {
	FileName?: string;
	fileName?: string;
	FileData?: Record<string, (string | null)[]>;
	fileData?: Record<string, (string | null)[]>;
}

export interface DebugResponse {
	success: boolean;
	files?: DebugFileResultDto[];
	errorMessage?: string;
}

interface LeakAlarmsState {
	data: LeakIncident[];
	filtered: LeakIncident[];
	isLoading: boolean;
	error: string | null;
	searchQuery: string;
	analyzing: boolean;
	generatingReport: boolean;
	pollingEnabled: boolean;
	pollingInterval: number; // in milliseconds
	// Analysis success tracking
	analysisSuccess: boolean | null;
	lastAnalysisRequest: AnalysisRequest | null;
	// Trends data
	trendsData: TrendsResponse | null;
	trendsLoading: boolean;
	trendsError: string | null;
	// Available folders
	availableFolders: string[];
	foldersLoading: boolean;
	foldersError: string | null;
	// CSV data state
	csvData: any | null;
	selectedModal: string | null;
	selectedFileName: string | null;
	// File search state
	searchResults: any | null;
	searchLoading: boolean;
	searchError: string | null;
	// Drag drop state
	dragDropData: DragDropResponse | null;
	dragDropLoading: boolean;
	dragDropError: string | null;
}

const initialState: LeakAlarmsState = {
	data: [],
	filtered: [],
	isLoading: false,
	error: null,
	searchQuery: '',
	analyzing: false,
	generatingReport: false,
	pollingEnabled: true,
	pollingInterval: 10000, // 10 seconds - reduced frequency for better performance
	// Analysis success tracking
	analysisSuccess: null,
	lastAnalysisRequest: null,
	// Trends data
	trendsData: null,
	trendsLoading: false,
	trendsError: null,
	// Available folders
	availableFolders: [],
	foldersLoading: false,
	foldersError: null,
	csvData: null,
	selectedModal: null,
	selectedFileName: null,
	searchResults: null,
	searchLoading: false,
	searchError: null,
	dragDropData: null,
	dragDropLoading: false,
	dragDropError: null,
};

export const fetchLeakAlarms = createAsyncThunk('leakAlarms/fetch', async () => {
	const response = await axios.get<any[]>(
		'http://localhost:5014/api/LeakAlarms/GetAll'
	);
	
	// Optimize data mapping with memoized date parsing
	const parseDate = (dateStr?: string | null): string => {
		if (!dateStr) return new Date().toISOString();
		try {
			const parsedDate = new Date(dateStr);
			return isNaN(parsedDate.getTime()) 
				? new Date().toISOString() 
				: parsedDate.toISOString();
		} catch {
			return new Date().toISOString();
		}
	};

	const mapped: LeakIncident[] = (response.data ?? []).map((it: any) => ({
		Id: it.Id ?? it.id,
		model: it.Model ?? it.model ?? '',
		vbs: it.Vbs ?? it.vbs ?? '',
		vbsAvgPeriod: it.vbsAvgPeriod ?? it.AvgPeriod ?? it.avgPeriod ?? '',
		leakSize: it.LeakSize ?? it.leakSize ?? '',
		leakDistance: it.LeakDistance ?? it.leakDistance ?? '',
		leakLeg: it.LeakLeg ?? it.leakLeg ?? '',
		leakStartTime: parseDate(it.LeakStartTime ?? it.leakStartTime ?? it.StartTime ?? it.startTime),
		leakEndTime: parseDate(it.LeakEndTime ?? it.leakEndTime ?? it.EndTime ?? it.endTime),
		isAnalyzed: it.IsAnalyzed ?? it.isAnalyzed ?? 0,
	}));
	
	return mapped;
});
function isoLocalUnspecified(d?: Date | string | number | null) {
	if (d == null) return null;
	const x = new Date(d);
	if (isNaN(x.getTime())) return null;
	const pad2 = (n: number) => String(n).padStart(2, '0');
	return `${x.getFullYear()}-${pad2(x.getMonth()+1)}-${pad2(x.getDate())}` +
		   `T${pad2(x.getHours())}:${pad2(x.getMinutes())}:${pad2(x.getSeconds())}`;
  }
  // -> "2025-09-08T10:00:00"
  
  
export const analyzeLeakAlarm = createAsyncThunk(
	'leakAlarms/analyze',
	async (req: AnalysisRequest) => {
	  const dateStartTime = new Date(req.StartTime);
	  const dateEndTime   = req.EndTime ? new Date(req.EndTime) : null;
  
	  const payload = {
		Id: req.id,
		Model: req.model,
		Vbs: req.vbs,
		AvgPeriod: req.vbsAvgPeriod,
		LeakSize: req.leakSize,
		LeakDistance: req.leakDistance ?? '',
		LeakLeg: req.leakLeg,
		StartTime: isoLocalUnspecified(dateStartTime),           // e.g. 2024-12-02T11:13:33+05:30
		EndTime: dateEndTime ? isoLocalUnspecified(dateEndTime) : null,
	  };
  
	  console.log('POSTing JSON:', JSON.stringify(payload)); // verify exactly what's sent
	  const response = await axios.post('http://localhost:5014/api/AlarmAnalysis/Analyze', payload, {
		headers: { 'Content-Type': 'application/json' }
	  });
	  
	  return {
		id: req.id,
		success: response.data.success,
		debugMode: Boolean(response.data?.debugMode ?? response.data?.DebugMode),
		request: req,
		errorMessage: response.data.errorMessage||'Analysis failed'
	  };
	}
  );
  

export const generateReport = createAsyncThunk(
	'leakAlarms/report',
	async (req: ReportRequest) => {
		const dateStartTime = new Date(req.StartTime);
		const dateEndTime   = req.EndTime ? new Date(req.EndTime) : null;
		try {
			const payload= {
				Id: req.id,
				Model: req.model,
				Vbs: req.vbs,
				AvgPeriod: req.vbsAvgPeriod,
				LeakSize: req.leakSize,
				LeakDistance: req.leakDistance ?? '',
				LeakLeg: req.leakLeg,
				StartTime: isoLocalUnspecified(dateStartTime),           // e.g. 2024-12-02T11:13:33+05:30
				EndTime: dateEndTime ? isoLocalUnspecified(dateEndTime) : null,
			};
			const response = await axios.post('http://localhost:5014/api/AlarmReport/Report', payload);
			return response.data;
		} catch (error) {
			console.error('Failed to generate report:', error);
			throw error;
		}
	}
);

export const fetchDebugData = createAsyncThunk<DebugResponse, AnalysisRequest>(
	'leakAlarms/debug',
	async (req: AnalysisRequest) => {
		const dateStartTime = new Date(req.StartTime);
		const dateEndTime   = req.EndTime ? new Date(req.EndTime) : null;
		try {
			const payload = {
				Id: req.id,
				Model: req.model,
				Vbs: req.vbs,
				AvgPeriod: req.vbsAvgPeriod,
				LeakSize: req.leakSize,
				LeakDistance: req.leakDistance ?? '',
				LeakLeg: req.leakLeg,
				StartTime: isoLocalUnspecified(dateStartTime),
				EndTime: dateEndTime ? isoLocalUnspecified(dateEndTime) : null,
			};
			console.log('POSTing Debug JSON:', JSON.stringify(payload)); // verify exactly what's sent
			const response = await axios.post<DebugResponse>('http://localhost:5014/api/Debug/Debugging', payload, {
				headers: { 'Content-Type': 'application/json' }
			});
			return response.data;
		} catch (error) {
			console.error('Failed to fetch debug data:', error);
			throw error;
		}
	}
);

export const fetchTrends = createAsyncThunk(
	'leakAlarms/fetchTrends',
	async (req: CsvQuery) => {
		const dateStartTime = new Date(req.StartTime);
		const dateEndTime   = req.EndTime ? new Date(req.EndTime) : null;
		try {
			// Backend expects payload wrapped in 'q' parameter with Pascal case properties
			const payload = {
				Id: req.id,
				Model: req.model,
				Vbs: req.vbs,
				AvgPeriod: req.vbsAvgPeriod, // Map vbsAvgPeriod to AvgPeriod
				LeakSize: req.leakSize,
				LeakDistance: req.leakDistance,
				LeakLeg: req.leakLeg,
				StartTime: isoLocalUnspecified(dateStartTime),           // e.g. 2024-12-02T11:13:33+05:30
		       EndTime: dateEndTime ? isoLocalUnspecified(dateEndTime) : null,
			};
			const response = await axios.post<TrendsResponse>('http://localhost:5014/api/AlarmReport/Trends', payload);
			return response.data;
		} catch (error) {
			console.error('Failed to fetch trends:', error);
			throw error;
		}
	}
);







export const fetchDragDropData = createAsyncThunk<DragDropResponse, DragDropRequest>(
    'leakAlarms/fetchDragDropData',
    async (req: DragDropRequest) => {
        const dateStartTime = new Date(req.StartTime);
        const dateEndTime = new Date(req.EndTime);
        
        try {
            // Collect all leak alarm data for backend
            const payload = {
                Id: req.id,
                Model: req.model,
                Vbs: req.vbs,
                AvgPeriod: req.vbsAvgPeriod,
                LeakSize: req.leakSize,
                LeakDistance: req.leakDistance,
                LeakLeg: req.leakLeg,
                StartTime: isoLocalUnspecified(dateStartTime),
                EndTime: isoLocalUnspecified(dateEndTime),
                InstumentedName: req.instrumentedName
            };
            const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5014';
            const response = await axios.post<DragDropResponse>(`${baseURL}/api/AlarmReport/DragDrop`, payload);
            return response.data;
        } catch (error) {
            
            throw error;
        }
    }
);

// Polling management
let pollingIntervalId: NodeJS.Timeout | null = null;

export const startPolling = createAsyncThunk(
	'leakAlarms/startPolling', 
	async (_: void, { dispatch, getState }) => {
		// Stop existing polling first
		if (pollingIntervalId) {
			clearInterval(pollingIntervalId);
		}

		// Initial fetch
		dispatch(fetchLeakAlarms());

		// Start polling every 10 seconds for better performance
		pollingIntervalId = setInterval(() => {
			const state = getState() as { leakAlarms: LeakAlarmsState };
			
			// Only poll if polling is enabled and not analyzing
			if (state.leakAlarms.pollingEnabled && !state.leakAlarms.analyzing) {
				dispatch(fetchLeakAlarms());
			}
		}, 10000); // 10 seconds

		return true;
	}
);

export const stopPolling = createAsyncThunk('leakAlarms/stopPolling', async () => {
	if (pollingIntervalId) {
		clearInterval(pollingIntervalId);
		pollingIntervalId = null;
	}
	return true;
});

export const setPollingEnabled = createAsyncThunk(
	'leakAlarms/setPollingEnabled',
	async (enabled: boolean, { dispatch }) => {
		if (enabled) {
			dispatch(startPolling());
		} else {
			dispatch(stopPolling());
		}
		return enabled;
	}
);

const applyFilter = (items: LeakIncident[], query: string) => {
	if (!query.trim()) return items;
	const q = query.toLowerCase();
	
	// Pre-compute searchable values for better performance
	return items.filter((it) => {
		// Check most common search fields first for early exit
		if (it.model?.toLowerCase().includes(q)) return true;
		if (it.vbs?.toLowerCase().includes(q)) return true;
		if (it.leakLeg?.toLowerCase().includes(q)) return true;
		if (it.leakSize?.toLowerCase().includes(q)) return true;
		if (it.leakDistance?.toLowerCase().includes(q)) return true;
		if (String(it.Id).includes(q)) return true;
		
		// Check remaining fields only if needed
		return it.vbsAvgPeriod?.toLowerCase().includes(q) || 
		       it.leakStartTime?.toLowerCase().includes(q) ||
		       it.leakEndTime?.toLowerCase().includes(q);
	});
};

const slice = createSlice({
	name: 'leakAlarms',
	initialState,
	reducers: {
		setSearchQuery(state, action: PayloadAction<string>) {
			state.searchQuery = action.payload;
			state.filtered = applyFilter(state.data, state.searchQuery);
		},
		togglePolling(state) {
			state.pollingEnabled = !state.pollingEnabled;
		},
		setPollingInterval(state, action: PayloadAction<number>) {
			state.pollingInterval = action.payload;
		},
	},
	extraReducers: (builder) => {
		builder
			.addCase(fetchLeakAlarms.pending, (state) => {
				state.isLoading = true;
				state.error = null;
			})
			.addCase(fetchLeakAlarms.fulfilled, (state, action) => {
				state.isLoading = false;
				state.data = action.payload;
				state.filtered = applyFilter(action.payload, state.searchQuery);
			})
			.addCase(fetchLeakAlarms.rejected, (state, action) => {
				state.isLoading = false;
				state.error = action.error.message ?? 'Failed to fetch leak alarms';
			})
			.addCase(analyzeLeakAlarm.pending, (state) => {
				state.analyzing = true;
			})
			.addCase(analyzeLeakAlarm.fulfilled, (state, action) => {
				state.analyzing = false;
				const { id, success } = action.payload;
				const row = state.data.find((d) => d.Id === id);
				if (row) row.isAnalyzed = 1;
				state.filtered = applyFilter(state.data, state.searchQuery);
				// Store the success status and request for potential report generation
				state.analysisSuccess = success;
				state.lastAnalysisRequest = action.payload.request;
			})
			.addCase(analyzeLeakAlarm.rejected, (state, action) => {
				state.analyzing = false;
				state.error = action.error.message ?? 'Analysis failed';
			})
			.addCase(generateReport.pending, (state) => {
				state.generatingReport = true;
			})
			.addCase(generateReport.fulfilled, (state, action) => {
				state.generatingReport = false;
				console.log('Report generated successfully. Folder path:', action.payload);
				// You can store the folder path in state if needed for UI display
			})
			.addCase(generateReport.rejected, (state, action) => {
				state.generatingReport = false;
				state.error = action.error.message ?? 'Report generation failed';
			})
			.addCase(startPolling.fulfilled, (state) => {
				state.pollingEnabled = true;
			})
			.addCase(stopPolling.fulfilled, (state) => {
				state.pollingEnabled = false;
			})
			.addCase(setPollingEnabled.fulfilled, (state, action) => {
				state.pollingEnabled = action.payload;
			})
			.addCase(fetchTrends.pending, (state) => {
				state.trendsLoading = true;
				state.trendsError = null;
			})
			.addCase(fetchTrends.fulfilled, (state, action) => {
				state.trendsLoading = false;
				state.trendsData = action.payload;
				state.trendsError = null;
			})
			.addCase(fetchTrends.rejected, (state, action) => {
				state.trendsLoading = false;
				state.trendsError = action.error.message ?? 'Failed to fetch trends data';
			})
		
		.addCase(fetchDragDropData.pending, (state) => {
			state.dragDropLoading = true;
			state.dragDropError = null;
		})
		.addCase(fetchDragDropData.fulfilled, (state, action) => {
			state.dragDropLoading = false;
			state.dragDropData = action.payload;
			state.dragDropError = null;
		})
		.addCase(fetchDragDropData.rejected, (state, action) => {
			state.dragDropLoading = false;
			state.dragDropError = action.error.message ?? 'Failed to fetch drag drop data';
		});
	},
});

export const { setSearchQuery, togglePolling, setPollingInterval } = slice.actions;

// Selectors
export const selectLeakAlarms = (s: RootState) => s.leakAlarms.data;
export const selectFilteredLeakAlarms = (s: RootState) => s.leakAlarms.filtered;
export const selectLeakAlarmsLoading = (s: RootState) => s.leakAlarms.isLoading;
export const selectLeakAlarmsError = (s: RootState) => s.leakAlarms.error;
export const selectAnalysisInProgress = (s: RootState) => s.leakAlarms.analyzing;
export const selectReportGenerationInProgress = (s: RootState) => s.leakAlarms.generatingReport;
export const selectSearchQuery = (s: RootState) => s.leakAlarms.searchQuery;
export const selectPollingEnabled = (s: RootState) => s.leakAlarms.pollingEnabled;
export const selectPollingInterval = (s: RootState) => s.leakAlarms.pollingInterval;
// Trends selectors
export const selectTrendsData = (s: RootState) => s.leakAlarms.trendsData;
export const selectTrendsLoading = (s: RootState) => s.leakAlarms.trendsLoading;
export const selectTrendsError = (s: RootState) => s.leakAlarms.trendsError;
// Available folders selectors
export const selectAvailableFolders = (s: RootState) => s.leakAlarms.availableFolders;
export const selectFoldersLoading = (s: RootState) => s.leakAlarms.foldersLoading;
export const selectFoldersError = (s: RootState) => s.leakAlarms.foldersError;
// CSV data selectors
export const selectCsvData = (s: RootState) => s.leakAlarms.csvData;
export const selectSelectedModal = (s: RootState) => s.leakAlarms.selectedModal;
export const selectSelectedFileName = (s: RootState) => s.leakAlarms.selectedFileName;
// File search selectors
export const selectSearchResults = (s: RootState) => s.leakAlarms.searchResults;
export const selectSearchLoading = (s: RootState) => s.leakAlarms.searchLoading;
export const selectSearchError = (s: RootState) => s.leakAlarms.searchError;
// Drag drop selectors
export const selectDragDropData = (s: RootState) => s.leakAlarms.dragDropData;
export const selectDragDropLoading = (s: RootState) => s.leakAlarms.dragDropLoading;
export const selectDragDropError = (s: RootState) => s.leakAlarms.dragDropError;

export default slice.reducer;


