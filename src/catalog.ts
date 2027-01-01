// Additional courses are enquiry-only. They never enter the fee or batch calculation.
export type CourseListing={
 id:string;revision:string;title:string;details:string;duration:string;timing:string;published:boolean;
};
export const listingLimits={title:100,details:2400,duration:80,timing:100};
export type ListingInput=Omit<CourseListing,'id'|'revision'>;
