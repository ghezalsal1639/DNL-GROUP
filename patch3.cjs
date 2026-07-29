const fs = require('fs');
let code = fs.readFileSync('src/pages/LoginPage.tsx', 'utf8');

code = code.replace(
  "  const companyLogo = localStorage.getItem('company_logo');",
  "  const [companyLogo, setCompanyLogo] = useState(localStorage.getItem('company_logo'));\n\n  useEffect(() => {\n    const interval = setInterval(() => {\n      const latestLogo = localStorage.getItem('company_logo');\n      if (latestLogo !== companyLogo) {\n        setCompanyLogo(latestLogo);\n      }\n    }, 2000);\n    return () => clearInterval(interval);\n  }, [companyLogo]);"
);

// Add useEffect and useState to imports if missing
if (!code.includes('useEffect')) {
  code = code.replace("import React, { useState }", "import React, { useState, useEffect }");
}
fs.writeFileSync('src/pages/LoginPage.tsx', code);
