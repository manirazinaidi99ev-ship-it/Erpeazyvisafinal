import { getVisaClients } from './src/controllers/visaController';

const req = {} as any;
const res = {
    status: (code: number) => ({
        json: (data: any) => console.log('STATUS', code, JSON.stringify(data, null, 2).substring(0, 500))
    }),
    json: (data: any) => console.log('SUCCESS:', data.count, 'clients returned. Sample:', JSON.stringify(data.data[0], null, 2))
} as any;

getVisaClients(req, res);
