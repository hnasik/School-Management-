const firebaseConfig = {
apiKey: "AIzaSyCOzfdIXBeh6drFhml4pOFEvPG8xV_Wjzw",
authDomain: "school-management-projec-9db7a.firebaseapp.com",
projectId: "school-management-projec-9db7a",
storageBucket: "school-management-projec-9db7a.firebasestorage.app",
messagingSenderId: "975842483778",
appId: "1:975842483778:web:d1708792ff56014f3317db"
};

if(!firebase.apps.length){
firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();

auth.onAuthStateChanged(async(user)=>{

if(!user){

window.location.href =
"login.html";

return;

}

await loadMarksheet(user);

});

async function loadMarksheet(user){

try{

const studentId =
localStorage.getItem(
"finalMarksheetStudentId"
);

const semester =
localStorage.getItem(
"finalMarksheetSemester"
);

if(!studentId || !semester){

alert(
"No Student Selected"
);

return;

}

// ====================
// SCHOOL SETTINGS
// ====================

const schoolDoc =
await db
.collection("school_settings")
.doc(user.uid)
.get();

if(schoolDoc.exists){

const school =
schoolDoc.data();

document.getElementById(
"schoolName"
).innerText =
school.schoolName || "";

document.getElementById(
"schoolAddress"
).innerText =
school.schoolAddress || "";

if(school.logo){

document.getElementById(
"schoolLogo"
).src =
school.logo;

}

if(
school.principalSignature
){

document.getElementById(
"principalSignature"
).src =
school.principalSignature;

}
}


// ====================
// STUDENT
// ====================

const studentDoc =
await db
.collection("students")
.doc(studentId)
.get();

if(!studentDoc.exists){

alert(
"Student Not Found"
);

return;

}

const student =
studentDoc.data();

document.getElementById(
"studentName"
).innerText =
student.name || "";

document.getElementById(
"studentRoll"
).innerText =
student.roll || "";

document.getElementById(
"studentClass"
).innerText =
student.studentClass || "";

document.getElementById(
"studentSession"
).innerText =
student.academicYear || "";

// Semester display was intentionally removed from the student information section.

// ====================
// MARKSHEET
// ====================

const marksheetSnapshot =
await db
.collection("marksheet_history")
.where(
"studentId",
"==",
studentId
)
.where(
"semester",
"==",
semester
)
.limit(1)
.get();

if(marksheetSnapshot.empty){

alert(
"No Marksheet Found"
);

return;

}

const marksheet =
marksheetSnapshot.docs[0].data();

// ===================================
// LOAD SUBJECTS FROM SCHOOL SETTINGS
// WITH CLASS NAME COMPATIBILITY
// ===================================

const className = student.studentClass;

// Firestore-? class document-?? possible ???
const classNameOptions = {
    "Nursery": [
        "Nursery",
        "NURSERY",
        "nursery"
    ],

    "LKG": [
        "LKG",
        "KG 1",
        "KG1",
        "kg1"
    ],

    "UKG": [
        "UKG",
        "KG 2",
        "KG2",
        "kg2"
    ]
};

// ??? special class ?? ??,
// ????? normal class name ??????? ????
const possibleClassNames =
    classNameOptions[className] ||
    [className];

let semesterDocs = null;

// ??? ??? possible Firestore class document check ????
for (const firestoreClassName of possibleClassNames) {

    const tempSemesterDocs =
        await db
        .collection("school_settings")
        .doc(user.uid)
        .collection("classes")
        .doc(firestoreClassName)
        .collection("semesters")
        .where("semester", "==", semester)
        .limit(1)
        .get();

    // Semester document ????? ????
    // ????? ??????? ????
    if (!tempSemesterDocs.empty) {

        semesterDocs =
            tempSemesterDocs;

        break;
    }
}

let settingsSubjects = [];

// ????? semester ???? subjects load ????
if (
    semesterDocs &&
    !semesterDocs.empty
) {

    settingsSubjects =
        semesterDocs
        .docs[0]
        .data()
        .subjects || [];

} else {

    console.warn(
        "No semester subjects found for:",
        {
            selectedClass: className,
            possibleClassNames,
            semester
        }
    );
}
const summarySnapshot =
await db
.collection("marksheet_history")
.where("studentId","==",studentId)
.get();
const summaryBody =
document.querySelector(
"#semesterSummaryTable tbody"
);

summaryBody.innerHTML = "";

// Sort semester names naturally:
// 1st, 2nd, 3rd, 4th ... first; then names without a leading number
// (Annual, Final, etc.) alphabetically. Case-insensitive.
const summaryData = [];

summarySnapshot.forEach(doc=>{
    summaryData.push(doc.data());
});

function getSemesterSortInfo(semesterName) {
    const name = String(semesterName || "").trim();
    const match = name.match(/^(\d+)\s*(?:st|nd|rd|th)\b/i);

    if (match) {
        return {
            group: 0,
            number: Number(match[1]),
            name: name.toLocaleLowerCase()
        };
    }

    return {
        group: 1,
        number: 0,
        name: name.toLocaleLowerCase()
    };
}

summaryData.sort((a, b) => {
    const aSort = getSemesterSortInfo(a.semester);
    const bSort = getSemesterSortInfo(b.semester);

    // Numbered semesters first, in numeric order (1st, 2nd, 3rd...).
    if (aSort.group !== bSort.group) {
        return aSort.group - bSort.group;
    }

    if (aSort.group === 0 && aSort.number !== bSort.number) {
        return aSort.number - bSort.number;
    }

    // Same number, or names without a leading number: alphabetical order.
    return aSort.name.localeCompare(bSort.name, undefined, {
        sensitivity: "base",
        numeric: true
    });
});

summaryData.forEach(data=>{

summaryBody.innerHTML += `
<tr>
<td>${data.semester || ""}</td>
<td>${data.semesterTotalMarks || 0}</td>
<td>${data.total || 0}</td>
<td>${data.percentage || 0}%</td>
<td>${data.grade || "-"}</td>
</tr>
`;

});
const tbody =
document.getElementById("subjectTable");

tbody.innerHTML = "";

let totalWritten = 0;
let totalOral = 0;
let totalMaxMarks = 0;

let obtainedWritten = 0;
let obtainedOral = 0;
let obtainedGrandTotal = 0;

settingsSubjects.forEach(settingSubject=>{

const obtained =
(marksheet.subjects || [])
.find(s =>
s.name.toLowerCase() ===
settingSubject.name.toLowerCase()
);

const maxWritten =
Number(settingSubject.written || 0);

const maxOral =
Number(settingSubject.oral || 0);

const maxTotal =
maxWritten + maxOral;

const obWritten =
Number(obtained?.written || 0);

const obOral =
Number(obtained?.oral || 0);

const obTotal =
obWritten + obOral;

totalWritten += maxWritten;
totalOral += maxOral;
totalMaxMarks += maxTotal;

obtainedWritten += obWritten;
obtainedOral += obOral;
obtainedGrandTotal += obTotal;

tbody.innerHTML += `

<tr>

<td>${settingSubject.name}</td>

<td>${maxWritten}</td>
<td>${maxOral}</td>
<td>${maxTotal}</td>

<td>${obWritten}</td>
<td>${obOral}</td>
<td>${obTotal}</td>

</tr>

`;

});

// TOTAL ROW
console.log("obtainedGrandTotal=", obtainedGrandTotal);
console.log("totalMaxMarks=", totalMaxMarks);

document.getElementById("totalMarks").innerText =
obtainedGrandTotal;

const percentage =
totalMaxMarks > 0
? ((obtainedGrandTotal / totalMaxMarks) * 100).toFixed(2)
: 0;

document.getElementById("percentage").innerText =
percentage;

// Overall result: add the maximum and obtained marks from every semester.
const allSemesterMax = summaryData.reduce(
    (sum, data) => sum + Number(data.semesterTotalMarks || 0), 0
);
const allSemesterObtained = summaryData.reduce(
    (sum, data) => sum + Number(data.total || 0), 0
);
const overallPercentage = allSemesterMax > 0
    ? (allSemesterObtained / allSemesterMax) * 100
    : 0;

// Use the same grade bands displayed in the Grade Table.
function getOverallGrade(value) {
    if (value >= 90) return "AA";
    if (value >= 80) return "A+";
    if (value >= 60) return "A";
    if (value >= 45) return "B+";
    if (value >= 35) return "B";
    if (value >= 25) return "C";
    return "D";
}

const overallGrade = allSemesterMax > 0
    ? getOverallGrade(overallPercentage)
    : "-";

document.getElementById("allSemesterMax").innerText = allSemesterMax;
document.getElementById("allSemesterObtained").innerText = allSemesterObtained;
document.getElementById("allSemesterPercentage").innerText =
    overallPercentage.toFixed(2) + "%";
document.getElementById("allSemesterGrade").innerText = overallGrade;

// The large Grade box must show the all-semester grade, not the selected semester grade.
document.getElementById("grade").innerText = overallGrade;

// POSITION BOX: Auto-load if saved in Firestore, otherwise editable directly
const positionBox = document.getElementById("positionBox");
if (positionBox) {
    positionBox.innerText =
        marksheet.position ||
        student.position ||
        student.finalPosition ||
        "";

    positionBox.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
            e.preventDefault();
            positionBox.blur();
        }
    });
}

tbody.innerHTML += `

<tr style="font-weight:bold;background:#f2f2f2">

<td>TOTAL</td>

<td>${totalWritten}</td>
<td>${totalOral}</td>
<td>${totalMaxMarks}</td>

<td>${obtainedWritten}</td>
<td>${obtainedOral}</td>
<td>${obtainedGrandTotal}</td>

</tr>

`;


}catch(error){

console.error(error);

alert(error.message);

}

}