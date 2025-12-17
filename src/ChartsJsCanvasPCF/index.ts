import { Chart, registerables } from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import annotationPlugin from 'chartjs-plugin-annotation';

Chart.register(...registerables);
Chart.register(zoomPlugin);
Chart.register(annotationPlugin);

interface IInputs {
    data: ComponentFramework.PropertyTypes.StringProperty;
    options: ComponentFramework.PropertyTypes.StringProperty;
    type: ComponentFramework.PropertyTypes.StringProperty;
    labelSize: ComponentFramework.PropertyTypes.NumberProperty;
    fontType: ComponentFramework.PropertyTypes.StringProperty;
    minDate: ComponentFramework.PropertyTypes.StringProperty;
    maxDate: ComponentFramework.PropertyTypes.StringProperty;
}

interface IOutputs {
    selectedItem?: string;
    lastSelected?: string;
    startDate?: string;
    endDate?: string;
}

export class ChartsJsCanvasPCF0017 implements ComponentFramework.StandardControl<IInputs, IOutputs> {

    private _container: HTMLDivElement;
    private _canvas: HTMLCanvasElement;
    private _chart: Chart;
    private _chartWrapper: HTMLDivElement;
    private _resizeObserver: ResizeObserver | null = null;
    private _selectedItem: string;
    private _previousData: string;
    private _previousOptions: string;
    private _previousType: any;
    private _previousLabelSize: number;
    private _previousFontType: string;
    private _lastSelected: string;
    private _notifyOutputChanged: () => void;
    
    // Date range slider properties
    private _sliderContainer: HTMLDivElement;
    private _startDateInput: HTMLInputElement;
    private _endDateInput: HTMLInputElement;
    private _sliderTrack: HTMLDivElement;
    private _sliderLeftHandle: HTMLDivElement;
    private _sliderRightHandle: HTMLDivElement;
    private _sliderSelectedRange: HTMLDivElement;
    private _startDate: Date | null;
    private _endDate: Date | null;
    private _minDate: Date | null;
    private _maxDate: Date | null;
    private _isDragging: 'left' | 'right' | null = null;

    public getOutputs(): IOutputs {
        return {
            selectedItem: this._selectedItem,
            lastSelected: this._lastSelected,
            startDate: this._startDate ? this.formatDateForOutput(this._startDate) : undefined,
            endDate: this._endDate ? this.formatDateForOutput(this._endDate) : undefined
        };
    }
    
    private formatDateForOutput(date: Date): string {
        // Format as MM/DD/YYYY
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const year = date.getFullYear();
        return `${month}/${day}/${year}`;
    }
    
    private parseDate(dateString: string | null | undefined): Date | null {
        if (!dateString) return null;
        
        // Try parsing MM/DD/YYYY format first
        const mmddyyyy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
        const match = dateString.match(mmddyyyy);
        if (match) {
            const month = parseInt(match[1], 10) - 1; // Month is 0-indexed
            const day = parseInt(match[2], 10);
            const year = parseInt(match[3], 10);
            const date = new Date(year, month, day);
            return isNaN(date.getTime()) ? null : date;
        }
        
        // Try standard Date parsing (YYYY-MM-DD, ISO format, etc.)
        const date = new Date(dateString);
        return isNaN(date.getTime()) ? null : date;
    }

    constructor() { }
    
    private createDateRangeSlider(): void {
        // Create slider container
        this._sliderContainer = document.createElement("div");
        this._sliderContainer.style.padding = '0.625rem'; // 10px equivalent, responsive
        this._sliderContainer.style.backgroundColor = '#f5f5f5';
        this._sliderContainer.style.borderBottom = '1px solid #ddd';
        this._sliderContainer.style.width = '100%';
        this._sliderContainer.style.minWidth = '0';
        this._sliderContainer.style.flex = '0 0 auto';
        this._sliderContainer.style.boxSizing = 'border-box';
        this._sliderContainer.style.overflowX = 'hidden';
        this._sliderContainer.style.overflowY = 'visible';
        
        // Create date inputs container
        const dateInputsContainer = document.createElement("div");
        dateInputsContainer.style.display = 'flex';
        dateInputsContainer.style.gap = 'clamp(5px, 1.5vw, 10px)'; // Responsive gap
        dateInputsContainer.style.marginBottom = '0.625rem';
        dateInputsContainer.style.alignItems = 'center';
        dateInputsContainer.style.width = '100%';
        dateInputsContainer.style.minWidth = '0';
        dateInputsContainer.style.boxSizing = 'border-box';
        dateInputsContainer.style.overflowX = 'hidden';
        dateInputsContainer.style.overflowY = 'visible';
        
        // Create start date input
        const startDateWrapper = document.createElement("div");
        startDateWrapper.style.display = 'flex';
        startDateWrapper.style.alignItems = 'center';
        startDateWrapper.style.gap = 'clamp(3px, 1vw, 5px)'; // Responsive gap
        startDateWrapper.style.flex = '1';
        startDateWrapper.style.minWidth = '0';
        startDateWrapper.style.maxWidth = '100%';
        startDateWrapper.style.boxSizing = 'border-box';
        
        this._startDateInput = document.createElement("input");
        this._startDateInput.type = 'date';
        this._startDateInput.style.flex = '1';
        this._startDateInput.style.minWidth = '0';
        this._startDateInput.style.maxWidth = '100%';
        this._startDateInput.style.padding = '0.3125rem'; // 5px equivalent
        this._startDateInput.style.border = '1px solid #ccc';
        this._startDateInput.style.borderRadius = '3px';
        this._startDateInput.style.boxSizing = 'border-box';
        this._startDateInput.style.fontSize = 'clamp(0.75rem, 1.5vw, 1rem)'; // Responsive font
        this._startDateInput.addEventListener('change', () => this.onStartDateChange());
        
        // Create calendar icon for start date (using a simple button with calendar emoji/icon)
        const startCalendarIcon = document.createElement("button");
        startCalendarIcon.innerHTML = '📅';
        startCalendarIcon.style.background = 'none';
        startCalendarIcon.style.border = 'none';
        startCalendarIcon.style.cursor = 'pointer';
        startCalendarIcon.style.fontSize = '16px';
        startCalendarIcon.style.flexShrink = '0';
        startCalendarIcon.style.padding = '0';
        startCalendarIcon.style.margin = '0';
        startCalendarIcon.addEventListener('click', () => this._startDateInput.showPicker());
        
        startDateWrapper.appendChild(this._startDateInput);
        startDateWrapper.appendChild(startCalendarIcon);
        
        // Create end date input
        const endDateWrapper = document.createElement("div");
        endDateWrapper.style.display = 'flex';
        endDateWrapper.style.alignItems = 'center';
        endDateWrapper.style.gap = 'clamp(3px, 1vw, 5px)'; // Responsive gap
        endDateWrapper.style.flex = '1';
        endDateWrapper.style.minWidth = '0';
        endDateWrapper.style.maxWidth = '100%';
        endDateWrapper.style.boxSizing = 'border-box';
        
        this._endDateInput = document.createElement("input");
        this._endDateInput.type = 'date';
        this._endDateInput.style.flex = '1';
        this._endDateInput.style.minWidth = '0';
        this._endDateInput.style.maxWidth = '100%';
        this._endDateInput.style.padding = '0.3125rem'; // 5px equivalent
        this._endDateInput.style.border = '1px solid #ccc';
        this._endDateInput.style.borderRadius = '3px';
        this._endDateInput.style.boxSizing = 'border-box';
        this._endDateInput.style.fontSize = 'clamp(0.75rem, 1.5vw, 1rem)'; // Responsive font
        this._endDateInput.addEventListener('change', () => this.onEndDateChange());
        
        // Create calendar icon for end date
        const endCalendarIcon = document.createElement("button");
        endCalendarIcon.innerHTML = '📅';
        endCalendarIcon.style.background = 'none';
        endCalendarIcon.style.border = 'none';
        endCalendarIcon.style.cursor = 'pointer';
        endCalendarIcon.style.fontSize = '16px';
        endCalendarIcon.style.flexShrink = '0';
        endCalendarIcon.style.padding = '0';
        endCalendarIcon.style.margin = '0';
        endCalendarIcon.addEventListener('click', () => this._endDateInput.showPicker());
        
        endDateWrapper.appendChild(this._endDateInput);
        endDateWrapper.appendChild(endCalendarIcon);
        
        dateInputsContainer.appendChild(startDateWrapper);
        dateInputsContainer.appendChild(endDateWrapper);
        
        // Create slider track container
        const sliderWrapper = document.createElement("div");
        sliderWrapper.style.position = 'relative';
        sliderWrapper.style.width = '100%';
        sliderWrapper.style.height = 'clamp(25px, 2.5vh, 30px)'; // Responsive height
        sliderWrapper.style.marginTop = '0.625rem';
        sliderWrapper.style.boxSizing = 'border-box';
        sliderWrapper.style.overflow = 'hidden';
        sliderWrapper.style.paddingLeft = '8px';
        sliderWrapper.style.paddingRight = '8px';
        
        // Create slider track
        this._sliderTrack = document.createElement("div");
        this._sliderTrack.style.position = 'relative';
        this._sliderTrack.style.width = '100%';
        this._sliderTrack.style.height = 'clamp(4px, 0.5vh, 6px)'; // Responsive height
        this._sliderTrack.style.backgroundColor = '#e0e0e0';
        this._sliderTrack.style.borderRadius = '3px';
        this._sliderTrack.style.cursor = 'pointer';
        this._sliderTrack.style.marginTop = 'clamp(10px, 1.5vh, 12px)';
        this._sliderTrack.style.boxSizing = 'border-box';
        
        // Create selected range
        this._sliderSelectedRange = document.createElement("div");
        this._sliderSelectedRange.style.position = 'absolute';
        this._sliderSelectedRange.style.height = '100%';
        this._sliderSelectedRange.style.backgroundColor = '#666';
        this._sliderSelectedRange.style.borderRadius = '3px';
        this._sliderSelectedRange.style.top = '0';
        this._sliderSelectedRange.style.boxSizing = 'border-box';
        
        // Create left handle
        this._sliderLeftHandle = document.createElement("div");
        this._sliderLeftHandle.style.position = 'absolute';
        this._sliderLeftHandle.style.width = 'clamp(12px, 1.5vw, 16px)'; // Responsive width
        this._sliderLeftHandle.style.height = 'clamp(12px, 1.5vw, 16px)'; // Responsive height
        this._sliderLeftHandle.style.borderRadius = '50%';
        this._sliderLeftHandle.style.backgroundColor = '#fff';
        this._sliderLeftHandle.style.border = '2px solid #666';
        this._sliderLeftHandle.style.cursor = 'grab';
        this._sliderLeftHandle.style.top = '50%';
        this._sliderLeftHandle.style.left = '0%';
        this._sliderLeftHandle.style.transform = 'translate(-50%, -50%)';
        this._sliderLeftHandle.style.zIndex = '2';
        this._sliderLeftHandle.style.userSelect = 'none';
        this._sliderLeftHandle.style.boxSizing = 'border-box';
        
        // Create right handle
        this._sliderRightHandle = document.createElement("div");
        this._sliderRightHandle.style.position = 'absolute';
        this._sliderRightHandle.style.width = 'clamp(12px, 1.5vw, 16px)'; // Responsive width
        this._sliderRightHandle.style.height = 'clamp(12px, 1.5vw, 16px)'; // Responsive height
        this._sliderRightHandle.style.borderRadius = '50%';
        this._sliderRightHandle.style.backgroundColor = '#fff';
        this._sliderRightHandle.style.border = '2px solid #666';
        this._sliderRightHandle.style.cursor = 'grab';
        this._sliderRightHandle.style.top = '50%';
        this._sliderRightHandle.style.left = '100%';
        this._sliderRightHandle.style.transform = 'translate(-50%, -50%)';
        this._sliderRightHandle.style.zIndex = '2';
        this._sliderRightHandle.style.userSelect = 'none';
        this._sliderRightHandle.style.boxSizing = 'border-box';
        
        // Add drag event listeners
        this._sliderLeftHandle.addEventListener('mousedown', (e) => this.startDrag('left', e));
        this._sliderRightHandle.addEventListener('mousedown', (e) => this.startDrag('right', e));
        this._sliderTrack.addEventListener('click', (e) => this.onTrackClick(e));
        
        this._sliderTrack.appendChild(this._sliderSelectedRange);
        this._sliderTrack.appendChild(this._sliderLeftHandle);
        this._sliderTrack.appendChild(this._sliderRightHandle);
        
        sliderWrapper.appendChild(this._sliderTrack);
        
        this._sliderContainer.appendChild(dateInputsContainer);
        this._sliderContainer.appendChild(sliderWrapper);
        
        this._container.appendChild(this._sliderContainer);
        
        // Add global mouse event listeners for dragging
        document.addEventListener('mousemove', (e) => this.onDrag(e));
        document.addEventListener('mouseup', () => this.stopDrag());
    }
    
    private onStartDateChange(): void {
        const newDate = this.parseDate(this._startDateInput.value);
        if (newDate && this.isDateValid(newDate, 'start')) {
            this._startDate = newDate;
            this.updateSliderFromDates();
            this._notifyOutputChanged();
        } else {
            // Reset to previous valid value
            if (this._startDate) {
                this._startDateInput.value = this.formatDateForInput(this._startDate);
            }
        }
    }
    
    private onEndDateChange(): void {
        const newDate = this.parseDate(this._endDateInput.value);
        if (newDate && this.isDateValid(newDate, 'end')) {
            this._endDate = newDate;
            this.updateSliderFromDates();
            this._notifyOutputChanged();
        } else {
            // Reset to previous valid value
            if (this._endDate) {
                this._endDateInput.value = this.formatDateForInput(this._endDate);
            }
        }
    }
    
    private formatDateForInput(date: Date): string {
        // Format as YYYY-MM-DD for date input
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    
    private isDateValid(date: Date, type: 'start' | 'end'): boolean {
        if (this._minDate && date < this._minDate) return false;
        if (this._maxDate && date > this._maxDate) return false;
        if (type === 'start' && this._endDate && date > this._endDate) return false;
        if (type === 'end' && this._startDate && date < this._startDate) return false;
        return true;
    }
    
    private updateSliderFromDates(): void {
        if (!this._minDate || !this._maxDate || !this._startDate || !this._endDate) return;
        
        const totalRange = this._maxDate.getTime() - this._minDate.getTime();
        const startPercent = ((this._startDate.getTime() - this._minDate.getTime()) / totalRange) * 100;
        const endPercent = ((this._endDate.getTime() - this._minDate.getTime()) / totalRange) * 100;
        
        this._sliderLeftHandle.style.left = `${startPercent}%`;
        this._sliderRightHandle.style.left = `${endPercent}%`;
        this._sliderSelectedRange.style.left = `${startPercent}%`;
        this._sliderSelectedRange.style.width = `${endPercent - startPercent}%`;
    }
    
    private updateDatesFromSlider(): void {
        if (!this._minDate || !this._maxDate) return;
        
        const trackRect = this._sliderTrack.getBoundingClientRect();
        const trackWidth = trackRect.width;
        const totalRange = this._maxDate.getTime() - this._minDate.getTime();
        
        const leftPercent = parseFloat(this._sliderLeftHandle.style.left) || 0;
        const rightPercent = parseFloat(this._sliderRightHandle.style.left) || 100;
        
        const startTime = this._minDate.getTime() + (totalRange * leftPercent / 100);
        const endTime = this._minDate.getTime() + (totalRange * rightPercent / 100);
        
        this._startDate = new Date(startTime);
        this._endDate = new Date(endTime);
        
        this._startDateInput.value = this.formatDateForInput(this._startDate);
        this._endDateInput.value = this.formatDateForInput(this._endDate);
        
        this._notifyOutputChanged();
    }
    
    private startDrag(handle: 'left' | 'right', e: MouseEvent): void {
        e.preventDefault();
        this._isDragging = handle;
        if (handle === 'left') {
            this._sliderLeftHandle.style.cursor = 'grabbing';
        } else {
            this._sliderRightHandle.style.cursor = 'grabbing';
        }
    }
    
    private onDrag(e: MouseEvent): void {
        if (!this._isDragging || !this._minDate || !this._maxDate) return;
        
        const trackRect = this._sliderTrack.getBoundingClientRect();
        const clickX = e.clientX - trackRect.left;
        const percent = Math.max(0, Math.min(100, (clickX / trackRect.width) * 100));
        
        if (this._isDragging === 'left') {
            const rightPercent = parseFloat(this._sliderRightHandle.style.left) || 100;
            const newPercent = Math.min(percent, rightPercent - 1);
            this._sliderLeftHandle.style.left = `${newPercent}%`;
            this._sliderSelectedRange.style.left = `${newPercent}%`;
            const currentWidth = rightPercent - newPercent;
            this._sliderSelectedRange.style.width = `${currentWidth}%`;
        } else {
            const leftPercent = parseFloat(this._sliderLeftHandle.style.left) || 0;
            const newPercent = Math.max(percent, leftPercent + 1);
            this._sliderRightHandle.style.left = `${newPercent}%`;
            const currentWidth = newPercent - leftPercent;
            this._sliderSelectedRange.style.width = `${currentWidth}%`;
        }
        
        this.updateDatesFromSlider();
    }
    
    private stopDrag(): void {
        if (this._isDragging) {
            this._sliderLeftHandle.style.cursor = 'grab';
            this._sliderRightHandle.style.cursor = 'grab';
            this._isDragging = null;
        }
    }
    
    private onTrackClick(e: MouseEvent): void {
        if (this._isDragging || !this._minDate || !this._maxDate) return;
        
        const trackRect = this._sliderTrack.getBoundingClientRect();
        const clickX = e.clientX - trackRect.left;
        const percent = (clickX / trackRect.width) * 100;
        
        const leftPercent = parseFloat(this._sliderLeftHandle.style.left) || 0;
        const rightPercent = parseFloat(this._sliderRightHandle.style.left) || 100;
        
        // Determine which handle is closer
        const distToLeft = Math.abs(percent - leftPercent);
        const distToRight = Math.abs(percent - rightPercent);
        
        if (distToLeft < distToRight && percent < rightPercent) {
            // Move left handle
            const newPercent = Math.min(percent, rightPercent - 1);
            this._sliderLeftHandle.style.left = `${newPercent}%`;
            this._sliderSelectedRange.style.left = `${newPercent}%`;
            this._sliderSelectedRange.style.width = `${rightPercent - newPercent}%`;
        } else if (percent > leftPercent) {
            // Move right handle
            const newPercent = Math.max(percent, leftPercent + 1);
            this._sliderRightHandle.style.left = `${newPercent}%`;
            this._sliderSelectedRange.style.width = `${newPercent - leftPercent}%`;
        }
        
        this.updateDatesFromSlider();
    }

    public init(context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void, state: ComponentFramework.Dictionary, container: HTMLDivElement): void {
        this._notifyOutputChanged = notifyOutputChanged;
        
        // Create main container
        this._container = document.createElement("div");
        this._container.id = "chartContainer";
        this._container.style.width = '100%';
        this._container.style.height = '100%';
        this._container.style.display = 'flex';
        this._container.style.flexDirection = 'column';
        this._container.style.boxSizing = 'border-box';
        this._container.style.overflow = 'hidden';
        container.appendChild(this._container);
        
        // Create date range slider container
        this.createDateRangeSlider();
        
        // Create chart container
        this._chartWrapper = document.createElement("div");
        this._chartWrapper.style.width = '100%';
        this._chartWrapper.style.flex = '1 1 0%';
        this._chartWrapper.style.minHeight = '0';
        this._chartWrapper.style.minWidth = '0';
        this._chartWrapper.style.overflow = 'hidden';
        this._chartWrapper.style.position = 'relative';
        this._chartWrapper.style.boxSizing = 'border-box';
        this._container.appendChild(this._chartWrapper);

        const canvas = document.createElement("canvas");
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.maxWidth = '100%';
        canvas.style.maxHeight = '100%';
        canvas.style.display = 'block';
        canvas.style.boxSizing = 'border-box';
        this._canvas = canvas;
        this._chartWrapper.appendChild(canvas);
        
        // Set up ResizeObserver to ensure chart stays within bounds
        this._resizeObserver = new ResizeObserver(() => {
            if (this._chart && this._chartWrapper) {
                const rect = this._chartWrapper.getBoundingClientRect();
                // Force canvas to respect container bounds
                if (this._canvas.width !== rect.width || this._canvas.height !== rect.height) {
                    this._chart.resize();
                }
            }
        });
        this._resizeObserver.observe(this._chartWrapper);

        this._chart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange'],
                datasets: [{
                    label: '# of Votes',
                    data: [12, 19, 3, 5, 2, 3],
                    backgroundColor: [
                        'rgba(255, 99, 132, 0.2)',
                        'rgba(54, 162, 235, 0.2)',
                        'rgba(255, 206, 86, 0.2)',
                        'rgba(75, 192, 192, 0.2)',
                        'rgba(153, 102, 255, 0.2)',
                        'rgba(255, 159, 64, 0.2)'
                    ],
                    borderColor: [
                        'rgba(255, 99, 132, 1)',
                        'rgba(54, 162, 235, 1)',
                        'rgba(255, 206, 86, 1)',
                        'rgba(75, 192, 192, 1)',
                        'rgba(153, 102, 255, 1)',
                        'rgba(255, 159, 64, 1)'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        type: 'linear',
                        beginAtZero: true
                    }
                },
                plugins: {
                    zoom: {
                        zoom: {
                            wheel: { enabled: true },
                            pinch: { enabled: true },
                            mode: "xy"
                        },
                        pan: {
                            enabled: true,
                            mode: "xy"
                        }
                    },
                    annotation: {
                        annotations: {
                            line1: {
                                type: "line",
                                yMin: 10,
                                yMax: 10
                            }
                        }
                    }
                },
                onClick: (event: any, elements: string | any[]) => {
                    if (elements.length > 0) {
                        const chartElement = elements[0];
                        console.log('Clicked item:', chartElement);
                        this._selectedItem = String(chartElement.index);
                        this._lastSelected = String(new Date().getTime());
                        this._notifyOutputChanged();
                    }
                },
            }
        });
        console.log(JSON.stringify(this._chart.data));
        console.log(JSON.stringify(this._chart.options));
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        try {
            const data = JSON.parse(context.parameters.data.raw || "{}");
            let options = JSON.parse(context.parameters.options.raw || "{}");
            const chartType = context.parameters.type.raw as any || 'bar';
            const labelSize = context.parameters.labelSize.raw || 10;
            const fontType = context.parameters.fontType.raw || 'Arial';
            
            // Handle date range slider inputs
            const minDateStr = context.parameters.minDate?.raw;
            const maxDateStr = context.parameters.maxDate?.raw;
            
            const newMinDate = this.parseDate(minDateStr);
            const newMaxDate = this.parseDate(maxDateStr);
            
            // Update min/max dates if they changed
            if (newMinDate !== this._minDate || newMaxDate !== this._maxDate) {
                this._minDate = newMinDate;
                this._maxDate = newMaxDate;
                
                // Set min/max attributes on date inputs
                if (this._startDateInput && this._endDateInput) {
                    if (this._minDate) {
                        this._startDateInput.min = this.formatDateForInput(this._minDate);
                        this._endDateInput.min = this.formatDateForInput(this._minDate);
                    }
                    if (this._maxDate) {
                        this._startDateInput.max = this.formatDateForInput(this._maxDate);
                        this._endDateInput.max = this.formatDateForInput(this._maxDate);
                    }
                    
                    // Initialize dates if not set
                    if (!this._startDate && this._minDate) {
                        this._startDate = new Date(this._minDate);
                        this._startDateInput.value = this.formatDateForInput(this._startDate);
                    }
                    if (!this._endDate) {
                        if (this._maxDate) {
                            this._endDate = new Date(this._maxDate);
                        } else if (this._startDate) {
                            // If no maxDate but we have startDate, set endDate to startDate
                            this._endDate = new Date(this._startDate);
                        }
                        if (this._endDate) {
                            this._endDateInput.value = this.formatDateForInput(this._endDate);
                        }
                    }
                    
                    // Ensure startDate <= endDate
                    if (this._startDate && this._endDate && this._startDate > this._endDate) {
                        this._endDate = new Date(this._startDate);
                        this._endDateInput.value = this.formatDateForInput(this._endDate);
                    }
                    
                    // Update slider position
                    if (this._minDate && this._maxDate && this._startDate && this._endDate) {
                        this.updateSliderFromDates();
                    } else if (this._minDate && this._maxDate) {
                        // Initialize slider handles to min and max if dates not set
                        this._sliderLeftHandle.style.left = '0%';
                        this._sliderRightHandle.style.left = '100%';
                        this._sliderSelectedRange.style.left = '0%';
                        this._sliderSelectedRange.style.width = '100%';
                    }
                }
            }

            options = {
                ...options,
                responsive: true,
                maintainAspectRatio: false,
                onClick: (event: any, elements: string | any[]) => {
                    if (elements.length > 0) {
                        const chartElement = elements[0];
                        console.log('Clicked item:', chartElement);
                        this._selectedItem = String(chartElement.index);
                        this._lastSelected = String(new Date().getTime());
                        this._notifyOutputChanged();
                    }
                },
            };

            if ((context.parameters.data.raw !== this._previousData)
                || (context.parameters.options.raw !== this._previousOptions)
                || (chartType !== this._previousType)
                || (labelSize !== this._previousLabelSize)
                || (fontType !== this._previousFontType)
            ) {
                //private _previousType: string;
                //private _previousLabelSize: number;
                //private _previousFontType: string;

                if (this._chart) {
                    this._chart.destroy();
                }
                Chart.defaults.font.size = labelSize;
                Chart.defaults.font.family = fontType;
                
                // Ensure canvas respects container size before creating chart
                if (this._chartWrapper) {
                    const rect = this._chartWrapper.getBoundingClientRect();
                    // Remove explicit width/height attributes that Chart.js might set
                    this._canvas.removeAttribute('width');
                    this._canvas.removeAttribute('height');
                }
                
                this._chart = new Chart(this._canvas, {
                    type: chartType,
                    data: data,
                    options: options
                });
                
                // Force resize after chart creation to ensure it fits
                setTimeout(() => {
                    if (this._chart) {
                        this._chart.resize();
                    }
                }, 0);
                this._previousData = context.parameters.data.raw ?? "";
                this._previousOptions = context.parameters.options.raw ?? "";
                this._previousType = chartType;
                this._previousLabelSize = labelSize;
                this._previousFontType = fontType;
            }
        } catch (error) {
            console.error("Error parsing JSON for chart data or options:", error);
        }
    }

    public destroy(): void {
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this._chart) {
            this._chart.destroy();
        }
    }
}