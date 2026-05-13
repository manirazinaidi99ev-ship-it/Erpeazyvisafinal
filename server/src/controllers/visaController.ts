import { Request, Response } from 'express';
import * as xlsx from 'xlsx';
import path from 'path';
import fs from 'fs';

const EXCEL_PATH = 'C:/Users/21623/Downloads/eazy-visa-erp-main/eazy-visa-erp-main/Allemagne.xlsx';

interface VisaCandidate {
  id: string;
  name: string;
  nationality: string;
  languageLevel: string;
  bacType: string;
  passportNumber: string;
  paymentStatus: 'full' | 'partial' | 'pending';
  processingStatus: 'admission_pending' | 'auslandportal' | 'embassy' | 'completed';
  amountPaid: number;
  amountTotal: number;
  submissionDate: string;
}

// Helper to normalize names for matching
const normalizeName = (name: string | undefined | null) => {
    if (!name) return '';
    return name.toLowerCase().trim().replace(/\s+/g, ' ');
};

export const getVisaClients = async (req: Request, res: Response) => {
  try {
    if (!fs.existsSync(EXCEL_PATH)) {
      console.error(`[Visa API] File not found: ${EXCEL_PATH}`);
      return res.status(404).json({ success: false, message: 'Fichier Allemagne.xlsx introuvable' });
    }

    const wb = xlsx.readFile(EXCEL_PATH, { cellDates: true });
    
    if (!wb.SheetNames || wb.SheetNames.length === 0) {
        throw new Error('Le fichier Excel est vide (aucune feuille trouvée)');
    }

    // --- 1. Read Statut Sheet (PRIMARY SOURCE) ---
    const statusSheetName = wb.SheetNames.find(n => n.trim().toLowerCase() === 'statut' || n.trim().toLowerCase() === 'status');
    let statusRaw: any[] = [];
    if (statusSheetName) {
        const sheet = wb.Sheets[statusSheetName];
        statusRaw = xlsx.utils.sheet_to_json<any>(sheet);
    } else {
        throw new Error('Feuille "Statut" introuvable dans Allemagne.xlsx');
    }

    // --- 2. Read Candidate Details Sheet (SECONDARY SOURCE) ---
    const preferredCandidateSheet = 'Liste 1 (tout ) ';
    let candidateSheetName = wb.SheetNames.includes(preferredCandidateSheet) 
        ? preferredCandidateSheet 
        : wb.SheetNames[0];
    
    let candidatesRaw: any[] = [];
    try {
        const sheet = wb.Sheets[candidateSheetName];
        candidatesRaw = xlsx.utils.sheet_to_json<any>(sheet);
    } catch (e) {
        console.warn(`[Visa API] Could not read candidates sheet "${candidateSheetName}"`);
    }

    // Create a searchable list of candidates
    const candidateList = candidatesRaw.map(row => {
        const firstName = String(row['PRENOM'] || row['Prénom'] || row['First Name'] || '').trim();
        const lastName = String(row['NOM'] || row['Nom'] || row['Last Name'] || '').trim();
        return {
            originalRow: row,
            fullName: normalizeName(`${firstName} ${lastName}`),
            lastName: normalizeName(lastName)
        };
    });

    const clients: VisaCandidate[] = statusRaw.map((statusRow, index) => {
        const rawName = String(statusRow['Nom'] || statusRow['NOM'] || statusRow['Name'] || '').trim();
        // Skip empty rows or totally invalid rows
        if (!rawName || rawName === 'undefined' || rawName.toLowerCase() === 'nom') return null;

        const normalizedSearchName = normalizeName(rawName);

        // --- Find Matching Details ---
        let match = candidateList.find(c => c.fullName === normalizedSearchName);
        if (!match) {
            // Try fuzzy matching (last name included, or substrings)
            match = candidateList.find(c => 
                c.fullName.includes(normalizedSearchName) || 
                normalizedSearchName.includes(c.fullName) || 
                (c.lastName && normalizedSearchName.includes(c.lastName))
            );
        }

        const candidateRow = match ? match.originalRow : {};

        // --- Payment Logic (Directly from Statut sheet) ---
        let paymentStatus: VisaCandidate['paymentStatus'] = 'pending';
        const isPaid = String(statusRow['Facture soldée'] || '').toLowerCase();
        
        let amountPaid = 0;
        let amountTotal = 0;
        
        // Exact value from the Excel sheet, no assumptions
        let soldeDu: number | null = null;
        if (statusRow['Solde dû'] !== undefined && statusRow['Solde dû'] !== null) {
             soldeDu = Number(statusRow['Solde dû']);
             if (!isNaN(soldeDu)) {
                 amountPaid = 0;
                 amountTotal = 0; 
             } else {
                 soldeDu = null;
             }
        }

        if (isPaid.includes('entièrement') || isPaid.includes('soldée') || isPaid.includes('oui') || statusRow['Solde dû'] === 0) {
             paymentStatus = 'full';
        } else if (isPaid.includes('partiellement') || statusRow['Date du 1er versement '] || statusRow['Versement']) {
             paymentStatus = 'partial';
        }

        // --- Processing Status Logic ---
        let processingStatus: VisaCandidate['processingStatus'] = 'admission_pending';
        
        const rawAdmission = String(statusRow['Statu admission '] || statusRow['Statut admission'] || '').toLowerCase();
        const rawAusland = String(statusRow['Statu auslandportal '] || statusRow['Statut auslandportal'] || '').toLowerCase();
        const rawEmbassy = String(statusRow['Statut Ambassade'] || '').toLowerCase();
        const rawComment = String(statusRow['commentaire'] || statusRow['Commentaire'] || '').toLowerCase();

        const combinedText = `${rawAdmission} ${rawAusland} ${rawEmbassy} ${rawComment}`;

        if (combinedText.includes('visa obtenu') || combinedText.includes('visa octroyé') || combinedText.includes('terminé') || combinedText.includes('fin ')) {
            processingStatus = 'completed';
        } else if (rawEmbassy && rawEmbassy !== 'null' && rawEmbassy !== 'undefined' && !rawEmbassy.includes('non statué') && rawEmbassy.trim() !== '') {
            processingStatus = 'embassy';
        } else if (combinedText.includes('ambassade') || combinedText.includes('embassy') || combinedText.includes('rv')) {
            processingStatus = 'embassy';
        } else if ((rawAusland && rawAusland !== 'null' && rawAusland !== 'undefined' && !rawAusland.includes('non statué') && rawAusland.trim() !== '') || rawAdmission.includes('obtenue') || combinedText.includes('auslandportal')) {
            processingStatus = 'auslandportal';
        } else {
            processingStatus = 'admission_pending';
        }

        // --- Date Logic ---
        let submissionDate = new Date().toISOString();
        if (statusRow['Date du 1er versement ']) {
            const d = new Date(statusRow['Date du 1er versement ']);
            if (!isNaN(d.getTime())) submissionDate = d.toISOString();
        }

        return {
            id: `V-${100 + index}`,
            name: rawName,
            nationality: String(candidateRow['NATIONALITE'] || candidateRow['Nationalité'] || 'N/A'),
            languageLevel: String(candidateRow['GOETHE CERTIFICAT'] || candidateRow['Niveau Langue'] || 'N/A'),
            bacType: String(candidateRow['Type de bac'] || candidateRow['BAC'] || 'N/A'),
            passportNumber: String(candidateRow['N°PASSEPORT'] || candidateRow['Passeport'] || 'N/A'),
            paymentStatus,
            processingStatus,
            amountPaid,
            amountTotal,
            soldeDu: soldeDu !== null ? soldeDu : (paymentStatus === 'full' ? 0 : null),
            submissionDate
        };
    }).filter(c => c !== null) as VisaCandidate[];

    console.log(`[Visa API] Successfully processed ${clients.length} clients based on Statut sheet.`);
    res.json({
      success: true,
      data: clients,
      count: clients.length
    });
  } catch (error: any) {
    console.error('[Visa API] Fatal Error in getVisaClients:', error);
    res.status(500).json({ 
        success: false, 
        message: 'Erreur lors de la lecture des données Visa', 
        error: error.message 
    });
  }
};
