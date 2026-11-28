$base = 'http://localhost:60867'
$results = "autotest3_results.txt"
try {
    $sess = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $r = Invoke-WebRequest "$base/auth/register" -WebSession $sess -UseBasicParsing
    $r.Content | Out-File -FilePath register_page.html -Encoding UTF8
    Add-Content $results "Fetched register page: length=$($r.Content.Length)"

    $m = [regex]::Match($r.Content, '<input[^>]*name="([^\"]+)"[^>]*value="([^\"]+)"')
    if (!$m.Success) { Add-Content $results 'CSRF not found'; exit 2 }
    $name = $m.Groups[1].Value; $token = $m.Groups[2].Value
    Add-Content $results "Found csrf name=$name token=$token"

    $uniq = [guid]::NewGuid().ToString().Substring(0,6)
    $email = "autotest+$uniq@example.com"
    $body = @{
        fullname='Auto Tester'
        email=$email
        password='Password123'
        confirmPassword='Password123'
        role='student'
        agree='true'
    }
    $body[$name] = $token

    $resp = Invoke-WebRequest "$base/auth/register" -Method Post -Body $body -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($resp -eq $null) { Add-Content $results 'No response from register'; exit 3 }
    Add-Content $results "Register status: $($resp.StatusCode)"
    $cont = $resp.Content
    if ($resp.StatusCode -ne 302) { Add-Content $results "Register page snippet: "$cont.Substring(0, [math]::Min(800, $cont.Length)) }

    # Login
    $r2 = Invoke-WebRequest "$base/auth/login" -WebSession $sess -UseBasicParsing
    $m2 = [regex]::Match($r2.Content, '<input[^>]*name="([^\"]+)"[^>]*value="([^\"]+)"')
    if (!$m2.Success) { Add-Content $results 'Login CSRF not found'; exit 4 }
    $name2 = $m2.Groups[1].Value; $token2 = $m2.Groups[2].Value
    Add-Content $results "Login csrf name=$name2 token=$token2"

    $loginBody = @{ email = $email; password = 'Password123' }
    $loginBody[$name2] = $token2
    $loginResp = Invoke-WebRequest "$base/auth/login" -Method Post -Body $loginBody -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($loginResp -eq $null) { Add-Content $results 'No response from login'; exit 5 }
    Add-Content $results "Login status: $($loginResp.StatusCode)"
    if ($loginResp.StatusCode -eq 302) {
        Add-Content $results 'Login redirected (likely success)'
        $courses = Invoke-WebRequest "$base/courses" -WebSession $sess -UseBasicParsing -MaximumRedirection 5 -ErrorAction SilentlyContinue
        if ($courses -eq $null) { Add-Content $results 'No response from courses'; exit 6 }
        Add-Content $results "Courses status: $($courses.StatusCode)"
        $snippet = $courses.Content
        Add-Content $results "Courses snippet: $($snippet.Substring(0, [math]::Min(800, $snippet.Length)))"
    } else {
        Add-Content $results "Login failed, snippet: $($loginResp.Content.Substring(0, [math]::Min(800, $loginResp.Content.Length)))"
    }
} catch {
    Add-Content $results "ERROR: $_"
    exit 9
}
