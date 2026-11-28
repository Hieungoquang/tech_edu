$base='http://localhost:61095'
try {
    $sess = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $r = Invoke-WebRequest "$base/auth/register" -WebSession $sess -UseBasicParsing
    $m = [regex]::Match($r.Content, '<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]+)"')
    if (!$m.Success) { Write-Output 'CSRF not found'; exit 2 }
    $name=$m.Groups[1].Value; $token=$m.Groups[2].Value
    Write-Output "Found csrf name=$name token=$token"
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
    $resp = Invoke-WebRequest "$base/auth/register" -Method POST -Body $body -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($null -eq $resp) { Write-Output 'No response from register'; exit 3 }
    Write-Output "Register status: $($resp.StatusCode)"
    if ($resp.StatusCode -eq 302) { Write-Output 'Register redirected (likely success). Visiting login page to perform login.' } else { Write-Output 'Register response snippet:'; $resp.Content.Substring(0,[math]::Min(400,$resp.Content.Length)) }

    # now login
    $r2 = Invoke-WebRequest "$base/auth/login" -WebSession $sess -UseBasicParsing
    $m2 = [regex]::Match($r2.Content, '<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]+)"')
    if (!$m2.Success) { Write-Output 'Login CSRF not found'; exit 4 }
    $name2=$m2.Groups[1].Value; $token2=$m2.Groups[2].Value
    Write-Output "Login csrf name=$name2 token=$token2"
    $loginBody = @{email=$email; password='Password123'}
    $loginBody[$name2] = $token2
    $loginResp = Invoke-WebRequest "$base/auth/login" -Method POST -Body $loginBody -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($null -eq $loginResp) { Write-Output 'No response from login'; exit 5 }
    Write-Output "Login status: $($loginResp.StatusCode)"
    if ($loginResp.StatusCode -eq 302) {
        Write-Output 'Login redirected (likely success). Now requesting /courses to verify authenticated view.'
        $courses = Invoke-WebRequest "$base/courses" -WebSession $sess -UseBasicParsing
        Write-Output "Courses status: $($courses.StatusCode); length=$($courses.Content.Length)"
        $snippet = $courses.Content.Substring(0,[math]::Min(800,$courses.Content.Length))
        Write-Output 'Courses page snippet:'
        Write-Output $snippet
    } else {
        Write-Output 'Login failed, snippet:'
        Write-Output $loginResp.Content.Substring(0,[math]::Min(800,$loginResp.Content.Length))
    }
} catch {
    Write-Output "ERROR: $_"
    exit 9
}
